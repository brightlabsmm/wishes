import "./globals.css";
import {Great_Vibes} from "next/font/google";
// Brand script font: the same one the-day.brightlabsmm.com uses for "The Day".
const script=Great_Vibes({weight:"400",subsets:["latin"],variable:"--font-script",display:"swap"})
export const metadata={title:"The Day • One Sky 2027",description:"ကောင်းကင်တစ်ခုတည်းအောက်မှာ အတူဆုတောင်းကြမယ်။"}
export default function Root({children}:{children:React.ReactNode}){return <html lang="my" className={script.variable}><body>{children}</body></html>}
