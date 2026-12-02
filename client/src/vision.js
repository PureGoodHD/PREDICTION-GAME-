import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";

let landmarkerPromise;

async function getLandmarker() {
  if (!landmarkerPromise) {
    landmarkerPromise = (async () => {
      const resolver = await FilesetResolver.forVisionTasks("/vision");
      try {
        return await HandLandmarker.createFromOptions(resolver, {
          baseOptions: { modelAssetPath: "/models/hand_landmarker.task", delegate: "GPU" },
          runningMode: "VIDEO",
          numHands: 1
        });
      } catch {
        return HandLandmarker.createFromOptions(resolver, {
          baseOptions: { modelAssetPath: "/models/hand_landmarker.task", delegate: "CPU" },
          runningMode: "VIDEO",
          numHands: 1
        });
      }
    })();
  }
  return landmarkerPromise;
}

export async function startCamera(video) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error("This browser cannot open a camera. Try the no-camera reading instead.");
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
  video.srcObject = stream;
  let landmarker;
  try {
    await video.play();
    landmarker = await getLandmarker();
  } catch (error) {
    stream.getTracks().forEach(track => track.stop());
    video.srcObject = null;
    landmarkerPromise = undefined;
    throw error;
  }
  return {
    stream,
    detect() {
      if (video.readyState < 2) return null;
      const result = landmarker.detectForVideo(video, performance.now());
      return result.landmarks?.[0] ?? null;
    },
    stop() {
      stream.getTracks().forEach(track => track.stop());
      landmarker.close();
      landmarkerPromise = undefined;
      video.srcObject = null;
    }
  };
}
