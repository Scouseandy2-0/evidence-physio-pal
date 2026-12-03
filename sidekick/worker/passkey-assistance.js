// Shared format for offline issuance and the gated Worker redemption handler.
export const GRANT_TTL_MS=15*60_000;
export const validMigrationCode=code=>typeof code==='string'&&/^[A-Za-z0-9_-]{43}$/.test(code);
export async function migrationProof(first,second){
 if(!validMigrationCode(first)||!validMigrationCode(second)||first===second) throw new Error('Invalid migration proofs');
 const material=new TextEncoder().encode('physiosidekick-migration-v1:'+first+':'+second);
 const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',material));
 return btoa(String.fromCharCode(...hash)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
