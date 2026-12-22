const consent = document.getElementById("consent");
const startBtn = document.getElementById("startBtn");
const cameraArea = document.getElementById("cameraArea");
const preview = document.getElementById("preview");
const countdown = document.getElementById("countdown");
const statusEl = document.getElementById("status");
const sendBtn = document.getElementById("sendBtn");
const retakeBtn = document.getElementById("retakeBtn");
const result = document.getElementById("result");

let stream = null;
let recorder = null;
let chunks = [];
let videoBlob = null;
let timer = null;

consent.addEventListener("change", () => startBtn.disabled = !consent.checked);

function stopCamera() {
  if (stream) stream.getTracks().forEach(track => track.stop());
  stream = null;
  preview.srcObject = null;
}

async function startRecording() {
  if (!consent.checked) return;
  startBtn.disabled = true;
  result.classList.add("hidden");
  cameraArea.classList.remove("hidden");
  sendBtn.classList.add("hidden");
  retakeBtn.classList.add("hidden");
  statusEl.textContent = "طلب إذن الكاميرا...";
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user", width: { ideal: 720 }, height: { ideal: 1280 } },
      audio: false
    });
    preview.srcObject = stream;
    await preview.play();
    chunks = [];
    const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp8")
      ? "video/webm;codecs=vp8" : "video/webm";
    recorder = new MediaRecorder(stream, { mimeType: mime });
    recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
    recorder.onstop = () => {
      videoBlob = new Blob(chunks, { type: "video/webm" });
      stopCamera();
      preview.srcObject = null;
      preview.src = URL.createObjectURL(videoBlob);
      preview.controls = true;
      countdown.textContent = "✓";
      statusEl.textContent = "تم تسجيل الفيديو. راجعه ثم اضغط إرسال.";
      sendBtn.classList.remove("hidden");
      retakeBtn.classList.remove("hidden");
      startBtn.disabled = false;
    };
    recorder.start();
    statusEl.textContent = "التسجيل بدأ — انظر إلى الكاميرا";
    let seconds = 8;
    countdown.textContent = seconds;
    timer = setInterval(() => {
      seconds--;
      countdown.textContent = seconds;
      if (seconds <= 0) {
        clearInterval(timer);
        if (recorder && recorder.state === "recording") recorder.stop();
      }
    }, 1000);
  } catch (err) {
    statusEl.textContent = "لم يتم تشغيل الكاميرا. تأكد من السماح لها واستخدم HTTPS.";
    startBtn.disabled = false;
    stopCamera();
  }
}

startBtn.addEventListener("click", startRecording);

retakeBtn.addEventListener("click", () => {
  preview.removeAttribute("src");
  preview.controls = false;
  videoBlob = null;
  startRecording();
});

sendBtn.addEventListener("click", async () => {
  if (!videoBlob || !consent.checked) return;
  sendBtn.disabled = true;
  statusEl.textContent = "جارٍ إرسال الفيديو...";
  const form = new FormData();
  form.append("video", videoBlob, "selfie-video.webm");
  form.append("consent", "yes");
  try {
    const response = await fetch("/api/submit", { method: "POST", body: form });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "حدث خطأ");
    result.textContent = data.message;
    result.classList.remove("hidden");
    statusEl.textContent = "تم إرسال الفيديو.";
    sendBtn.classList.add("hidden");
    retakeBtn.classList.add("hidden");
  } catch (err) {
    statusEl.textContent = err.message || "تعذّر الإرسال، حاول مجددًا.";
    sendBtn.disabled = false;
  }
});

window.addEventListener("beforeunload", () => {
  if (timer) clearInterval(timer);
  stopCamera();
});
