(() => {
"use strict";
const $ = id => document.getElementById(id);
const video = $("camera"), welcome = $("welcome"), shutter = $("shutter");
let stream = null, facing = "environment", currentMode = "FOTO", currentFilter = "none";
let recording = false, videoRecorder = null, videoChunks = [], liveRecorder = null;
let liveChunks = [], liveStarted = 0, torchOn = false, hardwareZoom = false;
let zoomValue = 1, mirrorSelfie = true, db = null, galleryItems = [];
const DB_NAME = "astra-camera-db", STORE = "media";
const FILTERS = {
  none:"none", dramatic:"contrast(1.35) saturate(.82) brightness(.96)",
  "dramatic-warm":"contrast(1.32) saturate(.95) sepia(.18) hue-rotate(-8deg)",
  vivid:"contrast(1.08) saturate(1.55)", "vivid-warm":"contrast(1.08) saturate(1.4) sepia(.12)",
  mono:"grayscale(1)", silvertone:"grayscale(1) contrast(1.18) brightness(1.06)",
  noir:"grayscale(1) contrast(1.65) brightness(.88)",
  warm:"sepia(.22) saturate(1.12)", cool:"saturate(.9) hue-rotate(8deg) brightness(1.02)"
};
function toast(msg){const el=$("toast");el.textContent=msg;el.classList.remove("hidden");clearTimeout(toast.t);toast.t=setTimeout(()=>el.classList.add("hidden"),3200)}
function island(msg){$("island").textContent=msg}
function setStatus(msg){$("recordStatus").textContent=msg}
function openSheet(id){$(id).classList.add("open")}
function closeSheet(id){$(id).classList.remove("open")}
document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",()=>closeSheet(b.dataset.close)));
$("settingsBtn").onclick=()=>openSheet("settingsSheet");
$("galleryBtn").onclick=async()=>{await refreshGallery();openSheet("gallerySheet")};
$("startBtn").onclick=startCamera;
function supportedMime(){
 if(!window.MediaRecorder)return "";
 return ["video/webm;codecs=vp9","video/webm;codecs=vp8","video/webm","video/mp4"].find(t=>MediaRecorder.isTypeSupported(t))||"";
}
function extension(mime){return mime.includes("mp4")?"mp4":mime.includes("webm")?"webm":"bin"}
function stopLiveBuffer(){
 if(liveRecorder && liveRecorder.state!=="inactive"){try{liveRecorder.stop()}catch(e){}}
 liveRecorder=null;liveChunks=[];
}
async function startCamera(){
 if(!navigator.mediaDevices?.getUserMedia){toast("Akses kamera tidak tersedia. Buka melalui HTTPS dan browser terbaru.");return}
 stopAllRecorders();
 if(stream)stream.getTracks().forEach(t=>t.stop());
 const [w,h]=($("resolution").value).split("x").map(Number);
 try{
  stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:facing},width:{ideal:w},height:{ideal:h}}});
  video.srcObject=stream;await video.play();
  welcome.classList.add("hidden");
  video.classList.toggle("mirror",facing==="user"&&mirrorSelfie);
  $("cameraName").textContent=facing==="user"?"FRONT CAMERA":"BACK CAMERA";
  setStatus("READY");island("ASTRA CAMERA");
  applyPreviewFilter();await applyZoom(zoomValue);startLiveBuffer();
 }catch(err){console.error(err);toast("Kamera gagal dibuka: "+(err.name==="NotAllowedError"?"izin kamera ditolak":err.message))}
}
function stopAllRecorders(){
 stopLiveBuffer();
 if(videoRecorder&&videoRecorder.state!=="inactive"){try{videoRecorder.stop()}catch(e){}}
 videoRecorder=null;recording=false;shutter.classList.remove("recording");
}
function startLiveBuffer(){
 stopLiveBuffer();
 if(!stream||!window.MediaRecorder||!MediaRecorder.isTypeSupported("video/webm"))return;
 try{
  const mime=supportedMime();liveRecorder=new MediaRecorder(stream,mime?{mimeType:mime}:undefined);
  liveChunks=[];liveStarted=Date.now();
  liveRecorder.ondataavailable=e=>{
   if(e.data?.size){liveChunks.push({blob:e.data,time:Date.now()});
    const cutoff=Date.now()-5200;
    // Pertahankan chunk pertama (header/container) agar hasil gabungan lebih mungkin terbaca.
    if(liveChunks.length>2)liveChunks=liveChunks.filter((c,i)=>i===0||c.time>cutoff);
   }
  };
  liveRecorder.start(250);
 }catch(e){console.warn("Live buffer unavailable",e)}
}
function applyPreviewFilter(){video.style.filter=FILTERS[currentFilter]||"none"}
async function applyZoom(value){
 zoomValue=Number(value);
 const track=stream?.getVideoTracks()[0], caps=track?.getCapabilities?.();
 hardwareZoom=!!(caps&&caps.zoom);
 if(hardwareZoom){
  const z=Math.min(caps.zoom.max,Math.max(caps.zoom.min,zoomValue));
  try{await track.applyConstraints({advanced:[{zoom:z}]});video.style.transform=facing==="user"&&mirrorSelfie?"scaleX(-1)":"none";return}catch(e){hardwareZoom=false}
 }
 const factor=Math.max(1,zoomValue*Number($("digitalZoom").value));
 video.style.transform=`scale(${factor})${facing==="user"&&mirrorSelfie?" scaleX(-1)":""}`;
}
document.querySelectorAll(".zoom").forEach(b=>b.onclick=async()=>{
 document.querySelectorAll(".zoom").forEach(x=>x.classList.remove("active"));b.classList.add("active");
 await applyZoom(Number(b.dataset.zoom));toast("Zoom "+b.dataset.zoom+"×");
});
$("digitalZoom").oninput=()=>applyZoom(zoomValue);
$("mirrorToggle").onchange=e=>{mirrorSelfie=e.target.checked;video.classList.toggle("mirror",facing==="user"&&mirrorSelfie);if(!hardwareZoom)applyZoom(zoomValue)};
$("gridToggle").onchange=e=>$("grid").classList.toggle("show",e.target.checked);
$("resolution").onchange=()=>{if(stream)startCamera()};
$("exposure").oninput=async e=>{
 const track=stream?.getVideoTracks()[0],caps=track?.getCapabilities?.();
 if(!caps||!("exposureCompensation" in caps)){toast("Exposure hardware tidak didukung perangkat ini.");return}
 try{await track.applyConstraints({advanced:[{exposureCompensation:Number(e.target.value)}]})}catch(err){toast("Exposure tidak dapat diubah.")}
};
$("filterOptions").onclick=e=>{
 const b=e.target.closest("[data-filter]");if(!b)return;
 currentFilter=b.dataset.filter;
 document.querySelectorAll("[data-filter]").forEach(x=>x.classList.toggle("active",x===b));
 applyPreviewFilter();
};
document.querySelectorAll("[data-mode]").forEach(b=>b.onclick=()=>{
 if(recording&&currentMode==="VIDEO")stopVideo();
 currentMode=b.dataset.mode;
 document.querySelectorAll("[data-mode]").forEach(x=>x.classList.toggle("active",x===b));
 $("liveLabel").textContent=currentMode==="LIVE"?"LIVE PHOTO ●":currentMode;
 $("hint").textContent=({
 FOTO:"Ketuk shutter untuk mengambil foto",
 LIVE:"Klip singkat sebelum dan sesudah foto",
 VIDEO:"Ketuk shutter untuk mulai / berhenti merekam",
 PORTRAIT:"Efek blur latar simulasi berbasis perangkat",
 CINEMATIC:"Rekam video; efek sinematik berbasis browser"
 })[currentMode];
});
$("switchBtn").onclick=()=>{facing=facing==="environment"?"user":"environment";startCamera()};
$("flashBtn").onclick=async()=>{
 const track=stream?.getVideoTracks()[0],caps=track?.getCapabilities?.();
 if(!caps?.torch){toast("Flash/torch tidak didukung kamera ini.");return}
 torchOn=!torchOn;try{await track.applyConstraints({advanced:[{torch:torchOn}]});$("flashBtn").style.color=torchOn?"#f4d98a":"white"}catch(e){torchOn=false;toast("Flash gagal diaktifkan.")}
};
function canvasPhoto(){
 if(!stream||!video.videoWidth){toast("Buka kamera terlebih dahulu.");return Promise.resolve(null)}
 const scale=zoomValue>1&&!hardwareZoom?Number($("digitalZoom").value)*zoomValue:1;
 const vw=video.videoWidth,vh=video.videoHeight;
 const cropW=vw/scale,cropH=vh/scale,sx=(vw-cropW)/2,sy=(vh-cropH)/2;
 const canvas=document.createElement("canvas");canvas.width=Math.round(cropW);canvas.height=Math.round(cropH);
 const ctx=canvas.getContext("2d");
 if(facing==="user"&&mirrorSelfie){ctx.translate(canvas.width,0);ctx.scale(-1,1)}
 ctx.filter=FILTERS[currentFilter]||"none";
 ctx.drawImage(video,sx,sy,cropW,cropH,0,0,canvas.width,canvas.height);
 return new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",.94));
}
function downloadBlob(blob,name){
 const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function dbOpen(){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open(DB_NAME,1);
  req.onupgradeneeded=()=>{const d=req.result;if(!d.objectStoreNames.contains(STORE))d.createObjectStore(STORE,{keyPath:"id",autoIncrement:true})};
  req.onsuccess=()=>{db=req.result;resolve(db)};req.onerror=()=>reject(req.error);
 });
}
async function saveItem(blob,type,name){
 try{if(!db)await dbOpen();return await new Promise((resolve,reject)=>{
  const tx=db.transaction(STORE,"readwrite");tx.objectStore(STORE).add({blob,type,name,created:Date.now()});
  tx.oncomplete=()=>resolve(true);tx.onerror=()=>reject(tx.error);
 })}catch(e){console.warn(e);toast("Penyimpanan internal gagal; file tetap bisa diunduh.");return false}
}
async function takePhoto(){
 const timer=Number($("timerSelect").value);
 if(timer){for(let n=timer;n>0;n--){$("timerCount").textContent=n;$("timerCount").classList.remove("hidden");await new Promise(r=>setTimeout(r,1000))}$("timerCount").classList.add("hidden")}
 const photo=await canvasPhoto();if(!photo)return;
 const stamp=Date.now(),photoName=`ASTRA_${stamp}.jpg`;
 $("flashOverlay").classList.remove("pop");void $("flashOverlay").offsetWidth;$("flashOverlay").classList.add("pop");
 await saveItem(photo,"photo",photoName);downloadBlob(photo,photoName);
 $("galleryBtn").innerHTML="✓";setTimeout(()=>$("galleryBtn").innerHTML="▧",1200);
 if(currentMode==="LIVE")await makeLiveClip(stamp);
 else toast("Foto tersimpan sebagai JPG.");
}
async function makeLiveClip(stamp){
 if(!liveRecorder||!window.MediaRecorder){toast("Foto tersimpan. Live video tidak didukung browser ini.");return}
 // Kumpulkan klip pre-capture, tunggu post-capture, lalu ekspor rekaman ring buffer.
 const pre=liveChunks.slice();await new Promise(r=>setTimeout(r,1600));
 const post=liveChunks.slice();
 const all=[...pre,...post],unique=[];
 for(const c of all){if(!unique.length||unique[unique.length-1]!==c)unique.push(c)}
 const mime=liveRecorder.mimeType||"video/webm";
 const blob=new Blob(unique.map(c=>c.blob),{type:mime});
 if(blob.size<10000){toast("Klip Live terlalu singkat pada browser ini.");return}
 const name=`ASTRA_LIVE_${stamp}.${extension(mime)}`;
 await saveItem(blob,"video",name);downloadBlob(blob,name);toast("Foto + klip Live berhasil dibuat.");
}
function startVideo(){
 if(!stream||!window.MediaRecorder){toast("Perekaman video tidak didukung browser ini.");return}
 try{
  const mime=supportedMime();videoChunks=[];videoRecorder=new MediaRecorder(stream,mime?{mimeType:mime}:undefined);
  videoRecorder.ondataavailable=e=>{if(e.data?.size)videoChunks.push(e.data)};
  videoRecorder.onstop=async()=>{
   const m=videoRecorder.mimeType||"video/webm",blob=new Blob(videoChunks,{type:m}),name=`ASTRA_VIDEO_${Date.now()}.${extension(m)}`;
   await saveItem(blob,"video",name);downloadBlob(blob,name);toast("Video berhasil disimpan.");island("ASTRA CAMERA");setStatus("READY");
  };
  videoRecorder.start(500);recording=true;shutter.classList.add("recording");island("● REC");setStatus("RECORDING");
 }catch(e){toast("Gagal memulai perekaman: "+e.message)}
}
function stopVideo(){if(videoRecorder&&videoRecorder.state!=="inactive")videoRecorder.stop();recording=false;shutter.classList.remove("recording")}
shutter.onclick=async()=>{
 if(!stream){toast("Buka kamera terlebih dahulu.");return}
 if(currentMode==="VIDEO"){recording?stopVideo():startVideo();return}
 await takePhoto();
};
async function refreshGallery(){
 try{if(!db)await dbOpen();galleryItems=await new Promise((resolve,reject)=>{
  const req=db.transaction(STORE,"readonly").objectStore(STORE).getAll();req.onsuccess=()=>resolve(req.result.sort((a,b)=>b.created-a.created));req.onerror=()=>reject(req.error)
 })}catch(e){galleryItems=[]}
 const grid=$("galleryGrid");grid.innerHTML="";
 if(!galleryItems.length){grid.innerHTML='<p style="grid-column:1/-1;color:#aaa;font-size:12px">Belum ada foto atau video.</p>';return}
 for(const item of galleryItems){
  const url=URL.createObjectURL(item.blob),cell=document.createElement("div");cell.className="gallery-item";
  const media=document.createElement(item.type==="video"?"video":"img");media.src=url;if(item.type==="video"){media.muted=true;media.playsInline=true}else media.alt=item.name;
  const dl=document.createElement("button");dl.textContent="↓";dl.title="Simpan ke perangkat";dl.onclick=()=>downloadBlob(item.blob,item.name);
  cell.append(media,dl);grid.append(cell);
 }
}
$("exportAll").onclick=async()=>{await refreshGallery();if(!galleryItems.length){toast("Galeri kosong.");return}galleryItems.forEach((x,i)=>setTimeout(()=>downloadBlob(x.blob,x.name),i*350));toast("Mengirim file satu per satu ke unduhan browser.")};
$("clearGallery").onclick=async()=>{
 if(!confirm("Hapus semua item dari galeri internal ASTRA? File yang sudah diunduh tidak ikut terhapus."))return;
 if(!db)await dbOpen();await new Promise(resolve=>{const tx=db.transaction(STORE,"readwrite");tx.objectStore(STORE).clear();tx.oncomplete=resolve});await refreshGallery();toast("Galeri internal dibersihkan.")
};
if("serviceWorker"in navigator&&location.protocol.startsWith("http"))window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(console.warn));
if(!("MediaRecorder"in window))$("hint").textContent="Browser ini tidak mendukung perekaman video.";
})();
