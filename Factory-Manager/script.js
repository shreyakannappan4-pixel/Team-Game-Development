// Find the canvas and its 2D drawing context before starting the game.
const canvas = document.getElementById("game-canvas");
const context = canvas.getContext("2d");

// Draw a calm factory scene as a placeholder for future gameplay.
function drawScene() {
    const width = canvas.width;
    const height = canvas.height;

    // Sky and distant hills.
    context.fillStyle = "#a7d8e8";
    context.fillRect(0, 0, width, height);

    context.fillStyle = "#83b9aa";
    context.beginPath();
    context.moveTo(0, 330);
    context.quadraticCurveTo(180, 240, 360, 330);
    context.quadraticCurveTo(600, 220, 820, 330);
    context.lineTo(width, 360);
    context.lineTo(width, height);
    context.lineTo(0, height);
    context.closePath();
    context.fill();

    // Factory buildings.
    context.fillStyle = "#596c78";
    context.fillRect(190, 245, 580, 185);

    context.fillStyle = "#435560";
    context.fillRect(285, 190, 150, 240);
    context.fillRect(500, 215, 205, 215);

    // Roof details and smokestacks.
    context.fillStyle = "#344650";
    context.fillRect(310, 160, 38, 95);
    context.fillRect(650, 175, 34, 65);
    context.fillRect(260, 228, 440, 18);

    // Factory windows.
    context.fillStyle = "#f4d18a";
    for (let x = 220; x <= 720; x += 72) {
        context.fillRect(x, 280, 34, 34);
        context.fillRect(x, 340, 34, 34);
    }

    // Main entrance and foreground ground.
    context.fillStyle = "#263943";
    context.fillRect(455, 345, 82, 85);

    context.fillStyle = "#526c55";
    context.fillRect(0, 430, width, height - 430);

    // A simple striped path adds a little color to the scene.
    context.fillStyle = "#d59e53";
    context.fillRect(420, 430, 150, 110);
    context.fillStyle = "#e7bb72";
    for (let y = 442; y < height; y += 28) {
        context.fillRect(488, y, 14, 14);
    }
}

// The animation loop redraws the scene each frame, ready for future updates.
function gameLoop() {
    drawScene();
    window.requestAnimationFrame(gameLoop);
}

// Start the game only when the browser provided a usable 2D context.
if (context) {
    gameLoop();
} else {
    console.error("Factory Manager could not get a 2D canvas context.");
}
