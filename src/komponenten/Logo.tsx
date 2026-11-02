import Image from 'next/image'
import logo from '../../public/logo-fair-fuer-kinder.jpg'

// Original-Logo der Initiative (weiße Schrift auf Pink)
export function Logo() {
  return <Image src={logo} alt="Fair für Kinder" priority className="h-auto w-48 sm:w-56" sizes="224px" />
}
