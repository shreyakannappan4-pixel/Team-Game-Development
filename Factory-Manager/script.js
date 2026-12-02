// Find the canvas and its 2D drawing context before starting the game.
const canvas = document.getElementById("game-canvas");
const context = canvas.getContext("2d");

// Keep the values that describe the current game in one easy-to-find place.
const gameState = {
    level: 1,
    score: 0,
    status: "Ready"
};

// Static order details for the interface; no order is generated or processed yet.
const orderDisplay = {
    productName: "Basic Widget",
    requiredQuantity: "10 units",
    status: "Pending"
};

// These fixed positions define the factory's future machine placement points.
const productionSlots = [
    { x: 112, label: "SLOT 01" },
    { x: 300, label: "SLOT 02" },
    { x: 488, label: "SLOT 03" },
    { x: 676, label: "SLOT 04" }
];

// Machine positions are shared by drawing and mouse interaction.
const machines = [
    { x: 137, y: 327, name: "ASSEMBLER", color: "#e1a94e" },
    { x: 513, y: 327, name: "PRESS", color: "#72a6aa" }
];

let selectedMachine = null;
let isDraggingMachine = false;
let dragOffsetX = 0;
let dragOffsetY = 0;

// Draw the existing factory setting behind the production floor.
function drawFactoryBackground() {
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

    // The factory building remains in the background of the production area.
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

    // Ground and the original striped path.
    context.fillStyle = "#526c55";
    context.fillRect(0, 430, width, height - 430);

    context.fillStyle = "#d59e53";
    context.fillRect(420, 430, 150, 110);
    context.fillStyle = "#e7bb72";
    for (let y = 442; y < height; y += 28) {
        context.fillRect(488, y, 14, 14);
    }
}

// Draw the marked bay and empty positions where future machines can be placed.
function drawProductionSlots() {
    context.fillStyle = "#263943";
    context.fillRect(76, 263, 808, 256);

    context.strokeStyle = "#536b75";
    context.lineWidth = 2;
    context.strokeRect(76, 263, 808, 256);

    context.fillStyle = "#f3b84b";
    context.font = "bold 17px Segoe UI, sans-serif";
    context.textAlign = "left";
    context.fillText("PRODUCTION AREA", 100, 292);

    productionSlots.forEach(function (slot) {
        context.fillStyle = "#344b55";
        context.fillRect(slot.x, 307, 172, 126);

        context.strokeStyle = "#82949a";
        context.lineWidth = 2;
        context.setLineDash([7, 5]);
        context.strokeRect(slot.x + 5, 312, 162, 116);
        context.setLineDash([]);

        context.fillStyle = "#d7e0df";
        context.font = "bold 12px Segoe UI, sans-serif";
        context.textAlign = "center";
        context.fillText(slot.label, slot.x + 86, 422);
    });
}

// Draw a stationary belt to connect the machine slots across the factory.
function drawConveyorBelt() {
    const beltX = 100;
    const beltY = 451;
    const beltWidth = 760;
    const beltHeight = 42;

    context.fillStyle = "#18252c";
    context.fillRect(beltX, beltY, beltWidth, beltHeight);

    context.fillStyle = "#68777b";
    context.fillRect(beltX, beltY + 5, beltWidth, 8);
    context.fillRect(beltX, beltY + beltHeight - 13, beltWidth, 8);

    // Repeated belt plates make the conveyor recognizable without animating it.
    context.fillStyle = "#a5afb0";
    for (let x = beltX + 14; x < beltX + beltWidth - 8; x += 32) {
        context.fillRect(x, beltY + 15, 20, 12);
    }

    // Conveyor rollers at both ends.
    context.fillStyle = "#f3b84b";
    context.fillRect(beltX - 8, beltY + 3, 10, beltHeight - 6);
    context.fillRect(beltX + beltWidth - 2, beltY + 3, 10, beltHeight - 6);
}

// Add simple, static machine illustrations to two of the future placement slots.
function drawPlaceholderMachines() {
    machines.forEach(function (machine) {
        // Machine body and front panel.
        context.fillStyle = machine.color;
        context.fillRect(machine.x, machine.y, 122, 72);

        context.fillStyle = "#263943";
        context.fillRect(machine.x + 12, machine.y + 16, 42, 34);

        context.fillStyle = "#f3f5f7";
        context.fillRect(machine.x + 20, machine.y + 24, 26, 18);

        // Top housing, indicator lights, and feet give each placeholder a machine-like shape.
        context.fillStyle = "#d8e0dc";
        context.fillRect(machine.x + 64, machine.y - 12, 42, 20);
        context.fillStyle = "#40535b";
        context.fillRect(machine.x + 70, machine.y - 7, 30, 10);

        context.fillStyle = "#8bc98f";
        context.beginPath();
        context.arc(machine.x + 110, machine.y + 12, 4, 0, Math.PI * 2);
        context.fill();

        context.fillStyle = "#18252c";
        context.fillRect(machine.x + 14, machine.y + 72, 12, 7);
        context.fillRect(machine.x + 96, machine.y + 72, 12, 7);

        context.fillStyle = "#ffffff";
        context.font = "bold 10px Segoe UI, sans-serif";
        context.textAlign = "center";
        context.fillText(machine.name, machine.x + 61, machine.y + 64);

        // Outline the active machine so selection remains visible after a click.
        if (machine === selectedMachine) {
            context.strokeStyle = "#f3b84b";
            context.lineWidth = 3;
            context.setLineDash([6, 4]);
            context.strokeRect(machine.x - 5, machine.y - 17, 132, 100);
            context.setLineDash([]);
        }
    });
}

// Convert browser pointer coordinates to the canvas's 960 by 540 drawing space.
function getCanvasCoordinates(event) {
    const bounds = canvas.getBoundingClientRect();

    if (bounds.width === 0 || bounds.height === 0) {
        return null;
    }

    return {
        x: (event.clientX - bounds.left) * (canvas.width / bounds.width),
        y: (event.clientY - bounds.top) * (canvas.height / bounds.height)
    };
}

// Return the topmost machine under the pointer, if there is one.
function getMachineAtPosition(position) {
    for (let index = machines.length - 1; index >= 0; index -= 1) {
        const machine = machines[index];
        const left = machine.x;
        const right = machine.x + 122;
        const top = machine.y - 12;
        const bottom = machine.y + 79;

        if (
            position.x >= left &&
            position.x <= right &&
            position.y >= top &&
            position.y <= bottom
        ) {
            return machine;
        }
    }

    return null;
}

// Select a machine on canvas press and remember where it was grabbed.
function handleCanvasMouseDown(event) {
    if (event.button !== 0) {
        return;
    }

    const position = getCanvasCoordinates(event);
    if (!position) {
        return;
    }

    selectedMachine = getMachineAtPosition(position);
    if (!selectedMachine) {
        return;
    }

    isDraggingMachine = true;
    dragOffsetX = position.x - selectedMachine.x;
    dragOffsetY = position.y - selectedMachine.y;
    canvas.style.cursor = "grabbing";
    event.preventDefault();
}

// Update the selected machine while the mouse is held, even outside the canvas.
function handleWindowMouseMove(event) {
    const position = getCanvasCoordinates(event);
    if (!position) {
        return;
    }

    if (isDraggingMachine && selectedMachine) {
        selectedMachine.x = position.x - dragOffsetX;
        selectedMachine.y = position.y - dragOffsetY;
        event.preventDefault();
        return;
    }

    if (event.target === canvas) {
        canvas.style.cursor = getMachineAtPosition(position) ? "grab" : "default";
    }
}

// End the drag on release and keep the selected-machine highlight in place.
function handleWindowMouseUp(event) {
    if (event.button !== 0) {
        return;
    }

    isDraggingMachine = false;

    const position = getCanvasCoordinates(event);
    if (event.target === canvas && position) {
        canvas.style.cursor = getMachineAtPosition(position) ? "grab" : "default";
    } else {
        canvas.style.cursor = "default";
    }
}

// Register canvas selection and window-level drag continuation/release handlers.
function setupMachineInteraction() {
    canvas.addEventListener("mousedown", handleCanvasMouseDown);
    canvas.addEventListener("dragstart", function (event) {
        event.preventDefault();
    });
    window.addEventListener("mousemove", handleWindowMouseMove);
    window.addEventListener("mouseup", handleWindowMouseUp);
    window.addEventListener("blur", function () {
        isDraggingMachine = false;
        canvas.style.cursor = "default";
    });
}

// Draw a reusable HUD card with a small label and a prominent value.
function drawHudCard(label, value, x, valueColor) {
    const cardY = 37;
    const cardWidth = 204;
    const cardHeight = 68;

    context.fillStyle = "#344b55";
    context.fillRect(x, cardY, cardWidth, cardHeight);

    context.strokeStyle = "#536b75";
    context.lineWidth = 1;
    context.strokeRect(x, cardY, cardWidth, cardHeight);

    context.textAlign = "center";
    context.fillStyle = "#afbdc9";
    context.font = "bold 10px Segoe UI, sans-serif";
    context.fillText(label, x + cardWidth / 2, cardY + 19);

    context.fillStyle = valueColor;
    context.font = "bold 18px Segoe UI, sans-serif";
    context.fillText(value, x + cardWidth / 2, cardY + 48);
}

// Keep all HUD information together above the production floor.
function drawHud() {
    context.fillStyle = "rgba(24, 37, 44, 0.94)";
    context.fillRect(24, 20, 912, 102);

    context.strokeStyle = "#536b75";
    context.lineWidth = 2;
    context.strokeRect(24, 20, 912, 102);

    drawHudCard("CURRENT LEVEL", String(gameState.level), 42, "#f3b84b");
    drawHudCard("CURRENT SCORE", String(gameState.score), 258, "#f3f5f7");
    drawHudCard("GAME STATUS", gameState.status.toUpperCase(), 474, "#a8d7a8");

    // This is only a display placeholder; no timer is started or updated.
    drawHudCard("TIME (PLACEHOLDER)", "--:--", 690, "#afbdc9");
}

// Show placeholder order details in a separate panel below the HUD.
function drawCurrentOrderPanel() {
    const panelX = 76;
    const panelY = 137;
    const panelWidth = 808;
    const panelHeight = 111;

    context.fillStyle = "#263943";
    context.fillRect(panelX, panelY, panelWidth, panelHeight);

    context.strokeStyle = "#f3b84b";
    context.lineWidth = 2;
    context.strokeRect(panelX, panelY, panelWidth, panelHeight);

    // A colored heading separates order information from the game HUD.
    context.fillStyle = "#344b55";
    context.fillRect(panelX + 2, panelY + 2, panelWidth - 4, 29);

    context.fillStyle = "#f3b84b";
    context.font = "bold 13px Segoe UI, sans-serif";
    context.textAlign = "left";
    context.fillText("CURRENT ORDER", panelX + 20, panelY + 21);

    const details = [
        { label: "PRODUCT", value: orderDisplay.productName, color: "#f3f5f7" },
        { label: "REQUIRED QUANTITY", value: orderDisplay.requiredQuantity, color: "#f3f5f7" },
        { label: "ORDER STATUS", value: orderDisplay.status, color: "#f3b84b" }
    ];

    details.forEach(function (detail, index) {
        const detailX = panelX + 18 + index * 262;
        const detailY = panelY + 39;

        context.fillStyle = "#344b55";
        context.fillRect(detailX, detailY, 246, 57);

        context.fillStyle = "#afbdc9";
        context.font = "bold 9px Segoe UI, sans-serif";
        context.textAlign = "left";
        context.fillText(detail.label, detailX + 12, detailY + 17);

        context.fillStyle = detail.color;
        context.font = "bold 14px Segoe UI, sans-serif";
        context.fillText(detail.value, detailX + 12, detailY + 41);
    });
}

// Draw every layer in order so the background stays behind the factory floor.
function drawScene() {
    drawFactoryBackground();
    drawHud();
    drawCurrentOrderPanel();
    drawProductionSlots();
    drawConveyorBelt();
    drawPlaceholderMachines();
}

// Redraw the static scene each frame, ready for future gameplay updates.
function gameLoop() {
    drawScene();
    window.requestAnimationFrame(gameLoop);
}

// Start the game only when the browser provided a usable 2D context.
if (context) {
    setupMachineInteraction();
    gameLoop();
} else {
    console.error("Factory Manager could not get a 2D canvas context.");
}
