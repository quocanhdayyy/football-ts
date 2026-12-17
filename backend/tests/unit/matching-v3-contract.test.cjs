const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const C=require('../../src/services/matching/config.ts'),{matchingV3OpenApi:spec}=require('../../src/docs/matching-v3.openapi.ts');
const F=require('../../src/services/matching/financial.ts'),R=require('../../src/services/matching/risk.ts');
test('portable OpenAPI stays in sync;local references resolve;all operations secured except login/register/health',()=>{
 assert.deepEqual(JSON.parse(fs.readFileSync(require.resolve('../../docs/api/matching-v3.openapi.json'),'utf8')),spec);
 const walk=v=>{if(!v||typeof v!=='object')return;if(Array.isArray(v.required))assert(v.required.length>0,'OpenAPI3.0 required arrays must not be empty');if(v.$ref){assert(v.$ref.startsWith('#/'));let at=spec;for(const key of v.$ref.slice(2).split('/'))at=at[key];assert(at,'unresolved '+v.$ref);}for(const x of Object.values(v))walk(x)};walk(spec);
 assert.equal(spec.security[0].bearerAuth.length,0);assert.deepEqual(spec.paths['/auth/login'].post.security,[]);
 const operations=new Set();for(const[path,entry]of Object.entries(spec.paths))for(const[method,op]of Object.entries(entry)){if(!['get','post','patch','delete'].includes(method))continue;assert(!operations.has(op.operationId));operations.add(op.operationId);if(!['/auth/login','/auth/register','/health'].includes(path))assert.equal(op.security,undefined);else assert.deepEqual(op.security,[]);}
 assert.equal(spec.components.schemas.Evaluation.properties.implementationStage.enum[0],C.IMPLEMENTATION_STAGE);
 assert.deepEqual(spec.components.schemas.EvaluateRequest.properties.roleIds.items.enum,C.roles.map(r=>r.id));
 assert.deepEqual(spec.components.schemas.Options.default,C.defaultOptions);
 assert.deepEqual(spec.components.schemas.EvaluateRequest.not,{required:['strategy','pillarWeights']});
 for(const action of ['evaluate','rank','search'])assert(spec.paths['/matching/v3/'+action].post);
 assert(spec.paths['/shortlist-items'].post);assert(spec.paths['/shortlist-items/{id}'].delete);
 assert(!spec.paths['/shortlists']);assert(!spec.paths['/shortlists/{id}']);
 assert(!spec.components.schemas.SearchRequest.properties.playerIds);assert(!spec.components.schemas.RankRequest.properties.save);
 for (const name of ['RankRequest','SearchRequest']) {
  assert.equal(spec.components.schemas[name].properties.pagination.$ref,'#/components/schemas/MatchingPagination');
 }
 assert.equal(spec.components.schemas.EvaluateRequest.properties.pagination,undefined);
 assert.deepEqual(Object.keys(spec.components.schemas.MatchingPagination.properties),['ranked','incomplete','excluded']);
 assert.deepEqual(spec.components.schemas.MatchingPageOverride.properties.pageSize.maximum,100);
 assert.equal(spec.components.schemas.Ranking.properties.meta.properties.pagination.properties.ranked.$ref,'#/components/schemas/MatchingGroupMeta');
 assert.equal(spec.components.schemas.Evaluation.properties.riskScore.nullable,true);
 assert.equal(spec.components.schemas.Evaluation.properties.config.properties.id.nullable,undefined);
});
test('affordability sanity:bounded,monotone,continuous at cap;does not invent score for missing amounts',()=>{
 for(const[cap,tau,a,b]of [[60,.2,.9,.3],[10,.5,.96,.36],[.3,.5,.9,.3]]){
  let previous=101;for(let i=0;i<=200;i++){const amount=cap*(1+tau)*i/200,result=F.affordability(amount,cap,tau,a,b);assert(result.score>=0&&result.score<=100);assert(result.score<=previous+1e-8);previous=result.score;}
  assert(Math.abs(F.affordability(cap,cap,tau,a,b).score-60)<1e-8);
  assert.equal(F.affordability(null,cap,tau,a,b).score,null);
 }
 const config=C.defaultV3Config(),options=C.parseOptions();let previous=101;
 for(let age=20;age<=40;age+=.1){const score=R.resaleAge(age);assert(score>=0&&score<=100);assert(score<=previous+1e-8);previous=score;}
 const ageOptions=[{...options,holdingYears:0},{...options,holdingYears:3}];assert(R.resaleAge(28+ageOptions[0].holdingYears)>=R.resaleAge(28+ageOptions[1].holdingYears));
 assert.equal(F.financial({fee:null,wage:null,budget:60,salaryLimit:10,contractYears:3},config,options).score,null);
});


test('OpenAPI covers every implemented router operation and declares pagination/RBAC', () => {
 const path = require('node:path');
 const directory = path.resolve(__dirname, '../../src/routes');
 const implemented = new Set();
 const add = (method, prefix, route) => {
  const url = (prefix + (route === '/' ? '' : route)).replace(/:([A-Za-z]+)/g, '{$1}');
  implemented.add(method.toUpperCase() + ' ' + url);
 };
 for (const filename of fs.readdirSync(directory).filter(name => name.endsWith('.ts'))) {
  const source = fs.readFileSync(path.join(directory, filename), 'utf8');
  const mounted = new Map([...source.matchAll(/router\.use\("([^"\n]+)", (\w+)\);/g)].map(m => [m[2],m[1]]));
  if (filename === 'catalog.routes.ts') {
   const methods = [...source.matchAll(/router\.(get|post|patch|delete)\("([^"\n]+)"/g)];
   for (const mount of source.matchAll(/router\.use\("([^"\n]+)", catalogResource\(/g)) {
    for (const method of methods) add(method[1], mount[1], method[2]);
   }
  } else {
   for (const m of source.matchAll(/^(\w+)\.(get|post|patch|delete)\("([^"\n]+)"/gm)) {
    const prefix = m[1] === 'router' ? filename === 'auth.routes.ts' ? '/auth' : '' : mounted.get(m[1]);
    assert.notEqual(prefix, undefined, `Unknown router mount for ${m[1]}`);
    add(m[2], prefix, m[3]);
   }
  }
 }
 const documented = new Set();
 for (const [url, entry] of Object.entries(spec.paths)) {
  for (const method of ['get','post','patch','delete']) if(entry[method]) documented.add(method.toUpperCase()+' '+url);
 }
 assert.deepEqual([...documented].sort(), [...implemented].sort());
 for(const route of ['/players','/player-stats','/contracts','/injury-history','/clubs','/users','/club-requirements','/shortlist-items','/transfers','/market-value-history','/matching-inputs','/shortlist-lists','/match-results','/notifications','/scoring-configs','/player-data-verifications','/audit-logs','/shortlist-lists/{id}/items']) {
  assert.equal(spec.paths[route].get['x-pagination'],'page');
  assert.deepEqual(spec.paths[route].get.parameters.slice(0,2).map(p=>p.name),['page','pageSize']);
  const schema = spec.paths[route].get.responses['200'].content['application/json'].schema;
  assert(schema.required.includes('meta'));
 }
 const filters={ '/players':['page','pageSize','q','position','league','clubId','season'], '/player-stats':['page','pageSize','playerId','season'], '/contracts':['page','pageSize','playerId','clubId','status'], '/injury-history':['page','pageSize','playerId'], '/shortlist-items':['page','pageSize','playerId','requirementId','shortlistId'] };
 for(const [route,names] of Object.entries(filters)) assert.deepEqual(spec.paths[route].get.parameters.map(p=>p.name),names);
 assert.equal(spec['x-scope'],'FULL_BACKEND');
 assert.equal(spec.components.schemas.User.properties.passwordHash,undefined);
 assert.equal(spec.components.schemas.Player.properties.marketValue.type,'string');
 assert.equal(spec.components.schemas.Player.properties.marketValue.nullable,true);
 assert.deepEqual(spec.paths['/users'].get['x-roles'],['ADMIN']);
 assert.deepEqual(spec.paths['/scoring-configs/active'].get['x-roles'],['SCOUT','ADMIN']);
 assert(spec.paths['/auth/login'].post.responses['429'].headers['Retry-After']);
 assert(spec.paths['/auth/register'].post.responses['429'].headers['Retry-After']);
 assert.equal(spec.paths['/auth/register'].post.requestBody.content['application/json'].schema.properties.role,undefined);
 console.log(`Verified ${implemented.size} operations against the actual route files.`);
});
