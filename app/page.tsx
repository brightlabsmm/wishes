'use client'
import {useEffect} from 'react'
export default function Page(){
useEffect(()=>{if(!document.querySelector('#show')){const s=document.createElement('script');s.id='show';s.type='module';s.src='/show.js?v='+process.env.NEXT_PUBLIC_BUILD;document.body.appendChild(s)}},[])
return <main id="app"/>
}
