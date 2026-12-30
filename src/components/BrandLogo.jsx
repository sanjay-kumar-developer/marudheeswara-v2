// Owner-supplied primary wordmarks with their original tagline and paper background.
export default function BrandLogo({ lang = 'en', className = '' }) {
  const tamil = lang === 'ta'
  return <img
    className={`official-brand ${className}`}
    src={tamil ? '/brand/tamil.webp' : '/brand/english.svg'}
    width={tamil ? 862 : 267}
    height={tamil ? 297 : 73}
    alt={tamil ? 'மருதீஸ்வரா — A Sangam of Flavours' : 'Marudheeswara — A Sangam of Flavours'}
    decoding="async"
  />
}
