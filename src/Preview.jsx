import React,{useEffect,useState} from 'react';
export default function Preview({blob}) {
 const [images,setImages]=useState([]),[error,setError]=useState('');
 useEffect(()=>{
  let alive=true,task;setImages([]);setError('');
  (async()=>{
   const {getDocument,GlobalWorkerOptions}=await import('pdfjs-dist/build/pdf.mjs');
   GlobalWorkerOptions.workerSrc=(await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
   if(!alive)return;
   task=getDocument({data:new Uint8Array(await blob.arrayBuffer()),isEvalSupported:false});
   const pdf=await task.promise;const pages=[];
   for(let i=1;i<=pdf.numPages;i++) {
    if(!alive)break;
    const page=await pdf.getPage(i),viewport=page.getViewport({scale:1.3});
    const canvas=document.createElement('canvas');canvas.width=viewport.width;canvas.height=viewport.height;
    await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
    pages.push(canvas.toDataURL('image/png'));canvas.width=0;canvas.height=0;
   }
   if(alive)setImages(pages);await pdf.destroy();
  })().catch(()=>{if(alive)setError('Visual preview could not render. Download the PDF and check it before use.');});
  return()=>{alive=false;if(task)task.destroy().catch(()=>{});};
 },[blob]);
 if(error)return <p role="alert" className="error">{error}</p>;
 if(!images.length)return <p role="status">Rendering the actual PDF…</p>;
 return <div className="pdf-pages">{images.map((src,i)=><figure key={i}><figcaption>Page {i+1} of {images.length}</figcaption><img src={src} alt={`Actual PDF preview, page ${i+1}`} /></figure>)}</div>;
}
