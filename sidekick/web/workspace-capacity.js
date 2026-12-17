// D1 publishes a 2,000,000-byte row/string limit. Reserve room for the
// owner, revision, timestamp and SQLite record header; no schema change.
export const workspaceStorageLimit=1900000;
export const workspaceRequestLimit=2*1024*1024;
export const utf8Bytes=value=>new TextEncoder().encode(value).byteLength;
export function workspaceCapacity(workspace){
  const bytes=utf8Bytes(JSON.stringify(workspace));
  const level=bytes>workspaceStorageLimit?'full':bytes>=workspaceStorageLimit*.95?'critical':bytes>=workspaceStorageLimit*.85?'high':bytes>=workspaceStorageLimit*.70?'notice':'normal';
  return {bytes,limit:workspaceStorageLimit,level,percent:Math.ceil(bytes/workspaceStorageLimit*100)};
}
export const capacityMessage='Account workspace capacity reached. Your pending changes remain on this device. Export a backup from Backups & privacy before reviewing and reducing records. Exporting does not remove or save records to your account.';
export function storageWriteAllowed(data,priorData,owner,updatedAt){
  const bytes=utf8Bytes(data);
  // Historical rows above the new guard remain editable without growth,
  // including reductions in stages, while respecting the provider row bound.
  const rowBytes=bytes+utf8Bytes(owner)+utf8Bytes(updatedAt)+8+256;
  return rowBytes<=2000000&&(bytes<=workspaceStorageLimit||
    (typeof priorData==='string'&&bytes<=utf8Bytes(priorData)));
}
