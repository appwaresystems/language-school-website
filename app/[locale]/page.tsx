import {notFound} from 'next/navigation';
import {content,locales, type Locale} from '../../lib/content';
import School from '../../components/School';
export function generateStaticParams(){return locales.map(locale=>({locale}));}
export async function generateMetadata({params}:{params:Promise<{locale:string}>}){const {locale}=await params; const t=content[locale as Locale]; return {title:t?`LUMA — ${t.rights}`:'LUMA',description:t?.intro,alternates:{languages:{ru:'/ru',en:'/en',hy:'/hy'}}};}
export default async function Page({params}:{params:Promise<{locale:string}>}){const {locale}=await params;if(!locales.includes(locale as Locale))notFound();return <School locale={locale as Locale}/>;}
