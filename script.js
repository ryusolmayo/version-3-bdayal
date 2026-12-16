const paperStage = document.getElementById("paperStage");
const paperFlipper = document.getElementById("paperFlipper");
const letterImage = document.getElementById("letterImage");
const drawingImage = document.getElementById("drawingImage");
const hint = document.getElementById("hint");

// ---------------- SETTINGS ----------------
const TOTAL_FRAMES = 7;
const FRAME_DURATION = 150;
const FRAME_SCALES = [0.20, 0.30, 0.40, 0.55, 0.75, 0.85, 1];

const DRAG_SENSITIVITY = 0.8;
const SNAP_DURATION = 600;
const MAX_TILT = 12;
const TILT_SENSITIVITY = 0.12;

// ---------------- STATE ----------------
let hasSeenDrawing = false;
let isAnimating = false;
let isUnfolded = false;
let isDragging = false;
let currentRotation = 0;
let startRotation = 0;
let currentTilt = 0;
let startX = 0;
let startY = 0;
let dragTiltDirection = -1;
let activePointerId = null;

const letterFrames = Array.from({ length: TOTAL_FRAMES }, (_, index) => {
    const frameNumber = String(index + 1).padStart(2, "0");
    return `assets/paper/letter/frame-${frameNumber}.png`;
});

function preloadImage(src) {
    return new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = resolve;
        image.onerror = () => reject(new Error(`Could not load ${src}`));
        image.src = src;
    });
}

async function preloadImages() {
    try {
        await Promise.all([
            ...letterFrames.map(preloadImage),
            preloadImage("assets/paper/drawing.png").then(() => {
                drawingImage.dataset.loaded = "true";
            })
        ]);
        paperStage.style.pointerEvents = "auto";
        hint.textContent = "Click to unfold";
    } catch (error) {
        // The drawing file is intentionally added by the user later.
        // Letter frames remain usable even before that file is supplied.
        const letterLoads = await Promise.allSettled(letterFrames.map(preloadImage));
        if (letterLoads.every(result => result.status === "fulfilled")) {
            paperStage.style.pointerEvents = "auto";
            hint.textContent = "Click to unfold";
            console.warn("Add your finished drawing at assets/paper/drawing.png.");
        } else {
            hint.textContent = "Some paper images could not be loaded.";
            console.error(error);
        }
    }
}

function playUnfoldAnimation() {
    isAnimating = true;
    hint.classList.add("hidden");

    let frameIndex = 0;
    function showNextFrame() {
        letterImage.src = letterFrames[frameIndex];
        letterImage.style.transform = `scale(${FRAME_SCALES[frameIndex]})`;

        if (frameIndex === TOTAL_FRAMES - 1) {
            isAnimating = false;
            isUnfolded = true;
            paperStage.classList.add("is-ready");
            hint.textContent = "Drag to flip the paper to reveal something";
            hint.classList.remove("hidden");
            return;
        }

        frameIndex += 1;
        window.setTimeout(showNextFrame, FRAME_DURATION);
    }

    showNextFrame();
}

function updatePaperTransform() {
    paperFlipper.style.transform =
        `rotateY(${currentRotation}deg) rotateX(${currentTilt}deg)`;
}

function pointerDown(event) {
    if (!isUnfolded) {
        if (!isAnimating) playUnfoldAnimation();
        return;
    }

    if (isAnimating || isDragging) return;

    isDragging = true;
    activePointerId = event.pointerId;
    startX = event.clientX;
    startY = event.clientY;
    startRotation = currentRotation;

    // Keep the established side-dependent tilt direction.
    const sideNumber = Math.abs(Math.round(currentRotation / 180)) % 2;
    dragTiltDirection = sideNumber === 1 ? 1 : -1;

    paperFlipper.style.transition = "none";
    paperStage.classList.add("is-dragging");
    paperStage.setPointerCapture(event.pointerId);
}

function pointerMove(event) {
    if (!isDragging || event.pointerId !== activePointerId) return;

    const deltaX = event.clientX - startX;
    const deltaY = event.clientY - startY;

    currentRotation = startRotation + deltaX * DRAG_SENSITIVITY;
    currentTilt = Math.max(
        -MAX_TILT,
        Math.min(MAX_TILT, deltaY * TILT_SENSITIVITY * dragTiltDirection)
    );

    updatePaperTransform();
}

function pointerUp(event) {
    if (!isDragging || (event && event.pointerId !== activePointerId)) return;

    isDragging = false;
    activePointerId = null;

    currentRotation = Math.round(currentRotation / 180) * 180;
    currentTilt = 0;

    paperFlipper.style.transition =
        `transform ${SNAP_DURATION}ms cubic-bezier(0.22, 1, 0.36, 1)`;

    updatePaperTransform();

    paperStage.classList.remove("is-dragging");

    const sideNumber = Math.abs(Math.round(currentRotation / 180)) % 2;

    // Remember when the drawing has been revealed.
    if (sideNumber === 1) {
        hasSeenDrawing = true;
    }

    // Keep the birthday message permanently after the first reveal.
    hint.textContent = hasSeenDrawing
        ? "Happy birthday, North :]"
        : "Drag to flip the paper to reveal something";
}

paperStage.addEventListener("pointerdown", pointerDown);
paperStage.addEventListener("pointermove", pointerMove);
paperStage.addEventListener("pointerup", pointerUp);
paperStage.addEventListener("pointercancel", pointerUp);

paperStage.style.pointerEvents = "none";
letterImage.style.transform = `scale(${FRAME_SCALES[0]})`;
preloadImages();
