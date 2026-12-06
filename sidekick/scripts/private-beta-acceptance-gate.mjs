// Browser-only acceptance adapter. The underlying candidate owns all login,
// session, CSRF, access and workspace rules. This adds scope and expiry.
export function acceptanceGate(candidate,{origin,until,paths,learning}){
 const assets=new Set(paths), educational=new Set(learning);
 // Cloudflare Static Assets redirects known .html documents to their
 // extensionless names. Admit only those exact names; both shapes still
 // pass through the candidate's normal sign-in and session checks.
 for(const slug of ['support','terms','cancellation','privacy','storage']){
  if(assets.has('/'+slug+'.html'))assets.add('/'+slug);
 }
 const readOnlyRoutes=new Set(['/api/account','/api/account/export','/api/membership','/api/paper','/api/library-preference','/api/learning-preferences']);
 const sessionPages=new Set(['/__preview/login','/__preview/account/login','/__preview/logout']);
 const postRoutes=new Set(['/api/account/login','/api/account/logout','/api/research']);
 const no=()=>new Response(null,{status:404,headers:{'cache-control':'no-store, private','x-robots-tag':'noindex, nofollow'}});
 return {async fetch(req,env,ctx){
  const u=new URL(req.url),p=u.pathname,m=req.method;
  if(u.origin!==origin||Date.now()>=until)return no();
  if(!((assets.has(p)&&['GET','HEAD'].includes(m))||(sessionPages.has(p)&&['GET','POST'].includes(m))||
   (readOnlyRoutes.has(p)&&m==='GET')||(postRoutes.has(p)&&m==='POST')||
   (p==='/api/workspace'&&['GET','PUT'].includes(m))||
   (educational.has(p)&&m==='GET')))return no();
  const headers=new Headers(req.headers);
  for(const key of [...headers.keys()])if(key.startsWith('oai-authenticated-')||key==='authorization')headers.delete(key);
  const bound={PREVIEW_PASSWORD:env.PREVIEW_PASSWORD,PREVIEW_SESSION_SECRET:env.PREVIEW_SESSION_SECRET,
   PREVIEW_LOGIN_LIMITER:env.PREVIEW_LOGIN_LIMITER,ASSETS:env.ASSETS,DB:env.DB,ACCOUNT_MODE:'multi',
   ACCOUNT_PASSWORD_UPGRADE:'false',PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',
   OPENALEX_PILOT:'false',CROSSREF_DOI_STATUS:'false',DOI_WORKSPACE:'false',
   LEARNING_PREFERENCE_SYNC:'false',LIBRARY_PREFERENCE_SYNC:'false'};
  return candidate.fetch(new Request(req,{headers}),bound,ctx);
 }};
}
