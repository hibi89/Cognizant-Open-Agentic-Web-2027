// Preserve whitespace inside JSON strings. Reject shadow keys and non-standard serializations.
export function recordJSON(text){
 if(typeof text!=='string'||text.length>65536)throw Error('Record too large')
 const value=JSON.parse(text)
 const packed=text.replace(/"(?:[^"\\]|\\.)*"|[ \t\r\n]+/g,token=>token.startsWith('"')?token:'')
 if(packed!==JSON.stringify(value))throw Error('Use an unmodified record')
 return value
}
