// Cloudflare documents no response body for successful Worker deletion.
// An empty success is valid only for DELETE, and inventory readback still
// independently controls whether the fixture's database may be removed.
export async function careerFixtureResponse(response,method='GET'){
 const body=await response.text();
 if(response.ok&&method==='DELETE'&&body.trim()==='')return true;
 let data;try{data=JSON.parse(body);}catch{}
 if(!response.ok||data?.success!==true)throw Object.assign(Error('Cloudflare request refused'),{
  providerStatus:response.status,providerCodes:(data?.errors??[]).map(e=>e.code),
 });
 return data.result;
}
