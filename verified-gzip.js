export async function verifiedGzipJSON(url,expectedHash,expectedBytes){
 const r=await fetch(url);if(!r.ok)throw new Error('Verified Manifest Unavailable');
 const raw=new Uint8Array(await r.arrayBuffer());
 if(raw[0]!==31||raw[1]!==139)throw new Error('Expected Raw GZIP Transport');
 const decoded=await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 if(decoded.byteLength!==expectedBytes)throw new Error('Manifest Length Verification Failed');
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',decoded)),b=>b.toString(16).padStart(2,'0')).join('');
 if(hash!==expectedHash)throw new Error('Manifest Integrity Verification Failed');
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(decoded));
}
