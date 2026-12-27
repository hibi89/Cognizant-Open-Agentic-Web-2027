// Public demo keys come from the application. Missing native Ed25519 is the
// only reason to use the pinned, same-origin verifier. No retry on a bad signature.
export async function verifyIssuer(jwk, signature, message) {
 if (jwk?.kty !== 'OKP' || jwk.crv !== 'Ed25519' || typeof jwk.x !== 'string' ||
     !/^[A-Za-z0-9_-]{43}$/.test(jwk.x) || signature.length !== 64) throw Error('Invalid issuer format')
 const subtle = globalThis.crypto?.subtle
 if (!subtle) throw Error('Secure browser required')
 let key
 try {
  key = await subtle.importKey('jwk', jwk, 'Ed25519', false, ['verify'])
 } catch (e) {
  if (e.name !== 'NotSupportedError') throw e
  const {verifyAsync} = await import('./vendor/ed25519.js')
  const raw = Uint8Array.from(atob(jwk.x.replace(/-/g,'+').replace(/_/g,'/') + '='), c => c.charCodeAt(0))
  return verifyAsync(signature, message, raw, {zip215:false})
 }
 return subtle.verify('Ed25519', key, signature, message)
}
