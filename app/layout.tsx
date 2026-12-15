import type { Metadata } from 'next';
import './globals.css';
import './theme.css';
import './shopping.css';
import ShoppingProvider from './shopping';
import ThemeSwitch from './theme-switch';
import {AccountProvider} from './account-context';
export const metadata: Metadata = {title:'ArtDecor 3D | Onde a arte ganha forma',description:'Placas de gesso 3D, molduras de teto e calculadora de projetos em Salto de Pirapora/SP.'};
export default function RootLayout({children}:{children:React.ReactNode}) {
  return <html lang="pt-BR" suppressHydrationWarning>
    <head><script dangerouslySetInnerHTML={{__html:"try{if(localStorage.getItem('artdecor-theme')==='light')document.documentElement.dataset.theme='light'}catch{}"}}/></head>
    <body><ThemeSwitch/><AccountProvider><ShoppingProvider>{children}</ShoppingProvider></AccountProvider></body>
  </html>;
}
