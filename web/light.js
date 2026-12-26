(()=>{
 const root=document.documentElement,system=matchMedia('(prefers-color-scheme:dark)')
 const key='co:light:v1'
 let choice
 try{choice=localStorage.getItem(key)}catch{}
 const apply=()=>{
  const dark=choice==='dark'||(choice!=='light'&&system.matches)
  root.dataset.theme=dark?'dark':'light'
  const btn=document.getElementById('theme')
  if(btn){btn.title=dark?'Use light mode':'Use dark mode';btn.setAttribute('aria-label',btn.title)}
 }
 apply()
 system.addEventListener('change',apply)
 document.addEventListener('DOMContentLoaded',()=>{
  apply()
  document.getElementById('theme').onclick=()=>{
   choice=root.dataset.theme==='dark'?'light':'dark'
   try{localStorage.setItem(key,choice)}catch{}
   apply()
  }
 })
})()
