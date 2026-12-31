// The voice engine never processes images; this stands in for the large image library.
export default function sharp() {
  throw new Error('Image processing is not available')
}
