const consent = document.getElementById("consent");
const startBtn = document.getElementById("startBtn");
const cameraArea = document.getElementById("cameraArea");
const countdown = document.getElementById("countdown");
const statusEl = document.getElementById("status");
const result = document.getElementById("result");

let stream = null;
let recorder = null;
let chunks = [];
let timer = null;

consent.addEventListener("change", () => {
  startBtn.disabled = !consent.checked;
});

function stopCamera() {
  if (stream) {
    stream.getTracks().forEach(track => track.stop());
    stream = null;
  }
}

async function startRecording() {
  if (!consent.checked) return;

  startBtn.disabled = true;
  cameraArea.classList.remove("hidden");
  result.classList.add("hidden");
  statusEl.textContent = "جارٍ تشغيل الكاميرا...";
  countdown.textContent = "8";

  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user" },
      audio: false
    });

    chunks = [];

    recorder = new MediaRecorder(stream, {
      mimeType: "video/webm"
    });

    recorder.ondataavailable = event => {
      if (event.data.size > 0) {
        chunks.push(event.data);
      }
    };

    recorder.onstop = async () => {
      const videoBlob = new Blob(chunks, {
        type: "video/webm"
      });

      stopCamera();

      statusEl.textContent = "جارٍ إرسال الفيديو...";

      const form = new FormData();
      form.append("video", videoBlob, "selfie-video.webm");
      form.append("consent", "yes");

      try {
        const response = await fetch("/api/submit", {
          method: "POST",
          body: form
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "حدث خطأ");
        }

        result.textContent =
          "تم تجهيز طلبك بنجاح ❤️ انتظر نتيجة التقييم";

        result.classList.remove("hidden");
        statusEl.textContent = "تم إرسال الفيديو بنجاح";

      } catch (error) {
        statusEl.textContent = error.message;
        startBtn.disabled = false;
      }
    };

    recorder.start();

    let seconds = 8;
    countdown.textContent = seconds;
    statusEl.textContent = "التسجيل بدأ";

    timer = setInterval(() => {
      seconds--;
      countdown.textContent = seconds;

      if (seconds <= 0) {
        clearInterval(timer);
        recorder.stop();
      }
    }, 1000);

  } catch (error) {
    statusEl.textContent =
      "تعذر تشغيل الكاميرا. تأكد من السماح بالوصول إليها.";

    stopCamera();
    startBtn.disabled = false;
  }
}

startBtn.addEventListener("click", startRecording);

window.addEventListener("beforeunload", () => {
  if (timer) clearInterval(timer);
  stopCamera();
});
