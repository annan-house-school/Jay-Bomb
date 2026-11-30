import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = {title:'Army Builders',description:'Build your base. Lead your army. Win the cup.',manifest:'/manifest.webmanifest',applicationName:'Army Builders',appleWebApp:{capable:true,title:'Army Builders',statusBarStyle:'default'},icons:{icon:'/icons/army-192.png',apple:'/icons/apple-touch-icon.png'}};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><head><meta name="theme-color" content="#273e33"/></head><body>{children}</body></html>}
