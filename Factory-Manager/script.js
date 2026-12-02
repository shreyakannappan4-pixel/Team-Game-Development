// Find the canvas and its 2D drawing context before starting the game.
const canvas = document.getElementById("game-canvas");
const context = canvas.getContext("2d");
const gameResult = document.getElementById("game-result");
const gameResultTitle = document.getElementById("game-result-title");
const gameResultMessage = document.getElementById("game-result-message");
const gameResultScore = document.getElementById("game-result-score");
const restartButton = document.getElementById("restart-button");

// Keep the values that describe the current game in one easy-to-find place.
const gameState = {
    level: 1,
    score: 0,
    status: "Ready",
    timeRemainingSeconds: null
};

const LEVEL_TWO_TIME_LIMIT_SECONDS = 120;

// Product types all use the existing ASSEMBLER and PRESS production sequence.
const PRODUCT_TYPES = [
    { id: "basic-widget", name: "Basic Widget" },
    { id: "steel-panel", name: "Steel Panel" },
    { id: "gear-assembly", name: "Gear Assembly" }
];

const REQUIRED_PRODUCTION_OPERATIONS = ["assembled", "pressed"];
const POINTS_PER_VALID_PRODUCT = 10;

let currentOrder = null;

// Generate a fresh order with a supported product type and a modest target quantity.
function generateOrder() {
    const productTypeIndex = Math.floor(Math.random() * PRODUCT_TYPES.length);
    const productType = PRODUCT_TYPES[productTypeIndex];
    const requiredQuantity = 5 + Math.floor(Math.random() * 11);

    currentOrder = {
        productTypeId: productType.id,
        productName: productType.name,
        requiredQuantity: requiredQuantity,
        completedQuantity: 0
    };

    return currentOrder;
}

// Create the first order before products are spawned or the scene is rendered.
generateOrder();

// These fixed positions define the factory's future machine placement points.
const productionSlots = [
    { x: 112, y: 307, width: 172, height: 126, label: "SLOT 01", occupiedBy: null },
    { x: 300, y: 307, width: 172, height: 126, label: "SLOT 02", occupiedBy: null },
    { x: 488, y: 307, width: 172, height: 126, label: "SLOT 03", occupiedBy: null },
    { x: 676, y: 307, width: 172, height: 126, label: "SLOT 04", occupiedBy: null }
];

const productionArea = { x: 76, y: 263, width: 808, height: 256 };

// Machine positions are shared by drawing and mouse interaction.
const machines = [
    {
        id: "assembler",
        x: 137,
        y: 327,
        slotIndex: 0,
        name: "ASSEMBLER",
        color: "#e1a94e",
        processingResult: "assembled",
        activeProductId: null
    },
    {
        id: "press",
        x: 513,
        y: 327,
        slotIndex: 2,
        name: "PRESS",
        color: "#72a6aa",
        processingResult: "pressed",
        activeProductId: null
    }
];

const MACHINE_WIDTH = 122;
const SLOT_SNAP_DISTANCE = 70;
const conveyor = { x: 100, y: 451, width: 760, height: 42 };
const PRODUCT_SIZE = 24;
const PRODUCT_SPEED = 110;
const PRODUCT_SPACING = 120;
const BLOCKER_PAUSE_SECONDS = 0.55;
const BLOCKER_CLEARANCE = 4;
const MAX_FRAME_DELTA = 0.05;

// Each blocker moves predictably within its own section of the production area.
const movingBlockers = [
    {
        id: "blocker-one",
        x: 260,
        y: conveyor.y + 6,
        width: 40,
        height: 30,
        minX: 150,
        maxX: 410,
        speed: 54,
        direction: 1
    },
    {
        id: "blocker-two",
        x: 620,
        y: conveyor.y + 6,
        width: 44,
        height: 30,
        minX: 530,
        maxX: 790,
        speed: 68,
        direction: -1
    }
];

const initialBlockerStates = movingBlockers.map(function (blocker) {
    return { x: blocker.x, direction: blocker.direction };
});

// Record each machine's initial valid position as its starting occupied slot.
machines.forEach(function (machine) {
    machine.lastValidX = machine.x;
    machine.lastValidY = machine.y;
    productionSlots[machine.slotIndex].occupiedBy = machine;
});

const initialMachineStates = machines.map(function (machine) {
    return {
        id: machine.id,
        x: machine.x,
        y: machine.y,
        slotIndex: machine.slotIndex
    };
});

let selectedMachine = null;
let isDraggingMachine = false;
let dragOffsetX = 0;
let dragOffsetY = 0;
let dragStartX = 0;
let dragStartY = 0;
let dragStartSlotIndex = null;

// Each product keeps its own location, travel distance, speed, and movement state.
const products = [];
let nextProductId = 1;
let distanceSinceLastProduct = 0;
let previousFrameTimestamp = null;
let levelTwoTimerTimestamp = null;

// Level 1 alternates between machine-placement actions and production milestones.
const tutorialPanel = document.getElementById("tutorial-panel");
const tutorialStepLabel = document.getElementById("tutorial-step");
const tutorialProgressLabel = document.getElementById("tutorial-progress-label");
const tutorialTitle = document.getElementById("tutorial-title");
const tutorialInstruction = document.getElementById("tutorial-instruction");
const tutorialButton = document.getElementById("tutorial-button");
const restartLevelOneButton = document.getElementById("restart-level-one-button");
const tutorialProgressItems = [
    { stepIndex: 1, label: "Place the ASSEMBLER", element: document.getElementById("tutorial-progress-assembler") },
    { stepIndex: 2, label: "Place the PRESS", element: document.getElementById("tutorial-progress-press") },
    { stepIndex: 3, label: "Process a product", element: document.getElementById("tutorial-progress-product") },
    { stepIndex: 4, label: "Complete the order", element: document.getElementById("tutorial-progress-order") }
];

const tutorialSteps = [
    {
        kind: "info",
        title: "Welcome to Level 1 Training",
        instruction: "Learn to place your machines, follow a product through the factory, and complete the current order. There is no time limit.",
        buttonText: "Begin Training"
    },
    {
        kind: "machine",
        machineId: "assembler",
        targetSlotIndex: 1,
        title: "Place the ASSEMBLER",
        instruction: "Click Start Step, then drag the ASSEMBLER from SLOT 01 into SLOT 02 and release it.",
        successMessage: "The ASSEMBLER is in SLOT 02. Products will be assembled when they reach its position.",
        buttonText: "Start Step"
    },
    {
        kind: "machine",
        machineId: "press",
        targetSlotIndex: 3,
        title: "Place the PRESS",
        instruction: "Click Start Step, then drag the PRESS from SLOT 03 into SLOT 04 and release it.",
        successMessage: "The PRESS is in SLOT 04. Products will be pressed after they reach the ASSEMBLER.",
        buttonText: "Start Step"
    },
    {
        kind: "first-product",
        title: "Follow a Product",
        instruction: "Watch a product travel left to right on the conveyor. It pauses at each machine, changes state, and earns points when it matches the order.",
        successMessage: "A matching product completed both machine operations. Check the completed quantity and score in the HUD.",
        buttonText: "Watch Production"
    },
    {
        kind: "complete-order",
        title: "Complete the Current Order",
        instruction: "Keep the factory running until the completed quantity reaches the required quantity. Matching products continue to earn points, and there is no time pressure.",
        successMessage: "The current order quantity is complete. You have finished the Level 1 training steps.",
        buttonText: "Watch Order",
        continueButton: "Finish Training"
    },
    {
        kind: "complete",
        title: "Level 1 Training Complete",
        instruction: "Level 1 is complete. Start Level 2 when you are ready; it adds a two-minute countdown.",
        buttonText: "Start Level 2"
    }
];

let tutorialStepIndex = 0;
let tutorialWaitingForAction = false;
let tutorialActionComplete = false;
let tutorialIsActive = true;

// Return the highlighted machine and slot for the active placement instruction.
function getTutorialPlacementTarget() {
    if (!tutorialIsActive) {
        return null;
    }

    const step = tutorialSteps[tutorialStepIndex];
    if (!step || step.kind !== "machine") {
        return null;
    }

    const machine = machines.find(function (item) {
        return item.id === step.machineId;
    });
    const slot = productionSlots[step.targetSlotIndex];

    if (!machine || !slot) {
        return null;
    }

    return {
        machine: machine,
        slot: slot,
        isComplete: tutorialActionComplete
    };
}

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
    const tutorialTarget = getTutorialPlacementTarget();

    context.fillStyle = "#263943";
    context.fillRect(productionArea.x, productionArea.y, productionArea.width, productionArea.height);

    context.strokeStyle = "#536b75";
    context.lineWidth = 2;
    context.strokeRect(productionArea.x, productionArea.y, productionArea.width, productionArea.height);

    context.fillStyle = "#f3b84b";
    context.font = "bold 18px Segoe UI, sans-serif";
    context.textAlign = "left";
    context.fillText("PRODUCTION AREA", 100, 292);

    productionSlots.forEach(function (slot) {
        const isOccupied = slot.occupiedBy !== null;

        context.fillStyle = isOccupied ? "#405c53" : "#344b55";
        context.fillRect(slot.x, slot.y, slot.width, slot.height);

        context.strokeStyle = isOccupied ? "#a8d7a8" : "#82949a";
        context.lineWidth = 2;
        context.setLineDash(isOccupied ? [] : [7, 5]);
        context.strokeRect(slot.x + 5, slot.y + 5, slot.width - 10, slot.height - 10);
        context.setLineDash([]);

        context.fillStyle = isOccupied ? "#a8d7a8" : "#d7e0df";
        context.font = "bold 10px Segoe UI, sans-serif";
        context.textAlign = "center";
        context.fillText(
            slot.label + (isOccupied ? " - OCCUPIED" : " - EMPTY"),
            slot.x + slot.width / 2,
            slot.y + 115
        );

        if (tutorialTarget && tutorialTarget.slot === slot) {
            context.strokeStyle = tutorialTarget.isComplete ? "#a8d7a8" : "#62dbe8";
            context.lineWidth = 4;
            context.setLineDash(tutorialTarget.isComplete ? [] : [8, 4]);
            context.strokeRect(
                slot.x - 4,
                slot.y - 4,
                slot.width + 8,
                slot.height + 8
            );
            context.setLineDash([]);

            context.fillStyle = tutorialTarget.isComplete ? "#a8d7a8" : "#62dbe8";
            context.font = "bold 10px Segoe UI, sans-serif";
            context.textAlign = "center";
            context.fillText(
                tutorialTarget.isComplete ? "PLACED" : "DROP HERE",
                slot.x + slot.width / 2,
                slot.y - 5
            );
        }
    });
}

// Draw a stationary belt to connect the machine slots across the factory.
function drawConveyorBelt() {
    context.fillStyle = "#18252c";
    context.fillRect(conveyor.x, conveyor.y, conveyor.width, conveyor.height);

    context.fillStyle = "#68777b";
    context.fillRect(conveyor.x, conveyor.y + 5, conveyor.width, 8);
    context.fillRect(conveyor.x, conveyor.y + conveyor.height - 13, conveyor.width, 8);

    // Repeated belt plates make the conveyor recognizable without animating it.
    context.fillStyle = "#a5afb0";
    for (let x = conveyor.x + 14; x < conveyor.x + conveyor.width - 8; x += 32) {
        context.fillRect(x, conveyor.y + 15, 20, 12);
    }

    // Conveyor rollers at both ends.
    context.fillStyle = "#f3b84b";
    context.fillRect(conveyor.x - 8, conveyor.y + 3, 10, conveyor.height - 6);
    context.fillRect(conveyor.x + conveyor.width - 2, conveyor.y + 3, 10, conveyor.height - 6);
}

// Create a product at the left entrance of the conveyor belt.
function spawnProduct() {
    const productType = PRODUCT_TYPES.find(function (type) {
        return type.id === currentOrder.productTypeId;
    });

    if (!productType) {
        throw new Error("Cannot spawn a product for an unsupported order type.");
    }

    products.push({
        id: nextProductId,
        productTypeId: productType.id,
        productName: productType.name,
        x: conveyor.x + 10,
        y: conveyor.y + (conveyor.height - PRODUCT_SIZE) / 2,
        width: PRODUCT_SIZE,
        height: PRODUCT_SIZE,
        speed: PRODUCT_SPEED,
        distanceTravelled: 0,
        state: "on-conveyor",
        blockedByBlockerId: null,
        blockPauseRemaining: 0,
        processingState: "unprocessed",
        processingMachineId: null,
        processedBy: [],
        processingHistory: [],
        orderEvaluationComplete: false,
        countedForOrder: false
    });

    nextProductId += 1;
}

// Start a clean conveyor run and release any machines held by removed products.
function resetProductLine() {
    products.length = 0;
    nextProductId = 1;
    distanceSinceLastProduct = 0;

    machines.forEach(function (machine) {
        machine.activeProductId = null;
    });
}

// Build the currently occupied machine route from left to right along the belt.
function getMachinesInConveyorOrder() {
    return machines.filter(function (machine) {
        const assignedSlot = productionSlots[machine.slotIndex];
        return assignedSlot && assignedSlot.occupiedBy === machine;
    }).sort(function (first, second) {
        return first.x - second.x;
    });
}

// Return the next unvisited station ahead of this product in the current layout.
function getNextMachineForProduct(product) {
    const orderedMachines = getMachinesInConveyorOrder();

    for (let index = 0; index < orderedMachines.length; index += 1) {
        const machine = orderedMachines[index];
        const alreadyProcessed = product.processedBy.indexOf(machine.id) !== -1;
        const machineHasPassed = product.x > machine.x + MACHINE_WIDTH;

        if (!alreadyProcessed && !machineHasPassed) {
            return machine;
        }
    }

    return null;
}

// Start processing only when the product reaches the next machine in its route.
function findMachineForProduct(product) {
    const nextMachine = getNextMachineForProduct(product);
    if (!nextMachine) {
        return null;
    }

    const overlapsMachine = (
        product.x + product.width >= nextMachine.x &&
        product.x <= nextMachine.x + MACHINE_WIDTH
    );

    return overlapsMachine ? nextMachine : null;
}

// Hold a product for one processing update and mark the machine as active.
function beginProductProcessing(product, machine) {
    product.state = "processing";
    product.processingState = "processing";
    product.processingMachineId = machine.id;
    machine.activeProductId = product.id;
}

// Complete the machine-specific action and let the product move again next update.
function finishProductProcessing(product) {
    const machine = machines.find(function (item) {
        return item.id === product.processingMachineId;
    });

    if (machine) {
        product.processingState = machine.processingResult;
        if (product.processedBy.indexOf(machine.id) === -1) {
            product.processedBy.push(machine.id);
            product.processingHistory.push({
                machineId: machine.id,
                machineName: machine.name,
                operation: machine.processingResult
            });
        }
        machine.activeProductId = null;
    }

    product.processingMachineId = null;
    product.state = "on-conveyor";
    validateProductForCurrentOrder(product);
}

// Require every production operation before checking the product against the order.
function hasCompletedRequiredOperations(product) {
    return REQUIRED_PRODUCTION_OPERATIONS.every(function (operation) {
        return product.processingHistory.some(function (entry) {
            return entry.operation === operation;
        });
    });
}

// Evaluate each fully processed product once; mismatches do not affect order or score.
function validateProductForCurrentOrder(product) {
    if (
        isGameEnded() ||
        (gameState.level === 2 && gameState.status !== "Playing") ||
        product.orderEvaluationComplete ||
        !hasCompletedRequiredOperations(product)
    ) {
        return false;
    }

    product.orderEvaluationComplete = true;
    if (product.productTypeId !== currentOrder.productTypeId) {
        return false;
    }

    product.countedForOrder = true;
    currentOrder.completedQuantity += 1;
    gameState.score += POINTS_PER_VALID_PRODUCT;

    if (
        gameState.level === 2 &&
        currentOrder.completedQuantity >= currentOrder.requiredQuantity
    ) {
        finishGame("win");
    }

    return true;
}

// Only spawn when the trailing product has travelled far enough to leave a safe gap.
function canSpawnProduct() {
    if (products.length === 0) {
        return true;
    }

    let trailingProduct = products[0];
    products.forEach(function (product) {
        if (product.x < trailingProduct.x) {
            trailingProduct = product;
        }
    });

    return trailingProduct.x >= conveyor.x + 10 + PRODUCT_SPACING;
}

// Move Level 2 blockers back and forth while keeping their full bodies in bounds.
function updateMovingBlockers(deltaTime) {
    if (gameState.level !== 2 || gameState.status !== "Playing") {
        return;
    }

    movingBlockers.forEach(function (blocker) {
        blocker.x += blocker.speed * blocker.direction * deltaTime;

        if (blocker.x <= blocker.minX) {
            blocker.x = blocker.minX;
            blocker.direction = 1;
        } else if (blocker.x >= blocker.maxX) {
            blocker.x = blocker.maxX;
            blocker.direction = -1;
        }
    });
}

// Check the product's next position against the moving blocker rectangles.
function findBlockerCollision(product, nextX) {
    if (gameState.level !== 2) {
        return null;
    }

    return movingBlockers.find(function (blocker) {
        const overlapsHorizontally =
            nextX + product.width > blocker.x &&
            nextX < blocker.x + blocker.width;
        const overlapsVertically =
            product.y + product.height > blocker.y &&
            product.y < blocker.y + blocker.height;

        return overlapsHorizontally && overlapsVertically;
    }) || null;
}

// A waiting product can move again once the blocker has cleared its immediate path.
function hasClearPathPastBlocker(product, blocker) {
    const gapAhead = blocker.x - (product.x + product.width);
    const gapBehind = product.x - (blocker.x + blocker.width);

    return gapAhead >= BLOCKER_CLEARANCE || gapBehind >= BLOCKER_CLEARANCE;
}

// Move products, hold them at active machines, and preserve spacing behind pauses.
function updateProducts(deltaTime) {
    if (isGameEnded()) {
        return;
    }

    products.sort(function (first, second) {
        return second.x - first.x;
    });

    for (let index = 0; index < products.length; index += 1) {
        if (isGameEnded()) {
            return;
        }

        const product = products[index];

        // Processing completes on the next update; no gameplay countdown is used.
        if (product.state === "processing") {
            finishProductProcessing(product);
            if (isGameEnded()) {
                return;
            }
            continue;
        }

        if (product.state === "blocked") {
            const blocker = gameState.level === 2
                ? movingBlockers.find(function (item) {
                    return item.id === product.blockedByBlockerId;
                })
                : null;

            if (!blocker) {
                product.state = "on-conveyor";
                product.blockedByBlockerId = null;
                product.blockPauseRemaining = 0;
            } else {
                product.blockPauseRemaining = Math.max(
                    0,
                    product.blockPauseRemaining - deltaTime
                );

                if (
                    product.blockPauseRemaining > 0 ||
                    !hasClearPathPastBlocker(product, blocker)
                ) {
                    continue;
                }

                product.state = "on-conveyor";
                product.blockedByBlockerId = null;
            }
        }

        const previousX = product.x;
        const productAhead = index > 0 ? products[index - 1] : null;
        const maximumX = productAhead
            ? productAhead.x - PRODUCT_SPACING
            : Infinity;
        const nextX = Math.min(product.x + product.speed * deltaTime, maximumX);
        const distanceMoved = nextX - previousX;

        product.x = nextX;
        product.distanceTravelled += distanceMoved;

        const blocker = findBlockerCollision(product, nextX);
        if (blocker) {
            product.x = previousX;
            product.distanceTravelled -= distanceMoved;
            product.state = "blocked";
            product.blockedByBlockerId = blocker.id;
            product.blockPauseRemaining = BLOCKER_PAUSE_SECONDS;
            continue;
        }

        const machine = findMachineForProduct(product);
        if (machine) {
            if (machine.activeProductId === null) {
                beginProductProcessing(product, machine);
            } else if (machine.activeProductId !== product.id) {
                // Wait just before a busy machine instead of passing through it.
                product.x = previousX;
                product.distanceTravelled -= distanceMoved;
            }
        }
    }

    // Product spacing is distance-based, and spawning pauses if the belt entrance is crowded.
    distanceSinceLastProduct += PRODUCT_SPEED * deltaTime;
    if (
        distanceSinceLastProduct >= PRODUCT_SPACING &&
        canSpawnProduct()
    ) {
        distanceSinceLastProduct -= PRODUCT_SPACING;
        spawnProduct();
    }

    // Products leave the scene once they have travelled completely past the belt.
    for (let index = products.length - 1; index >= 0; index -= 1) {
        if (products[index].x >= conveyor.x + conveyor.width) {
            products[index].state = "off-conveyor";
            products.splice(index, 1);
        }
    }
}

// Keep blockers out of Level 1 and draw them beneath products on the conveyor.
function drawMovingBlockers() {
    if (gameState.level !== 2) {
        return;
    }

    movingBlockers.forEach(function (blocker) {
        context.fillStyle = "#8f3548";
        context.fillRect(blocker.x, blocker.y, blocker.width, blocker.height);

        context.strokeStyle = "#ff8a73";
        context.lineWidth = 2;
        context.strokeRect(blocker.x, blocker.y, blocker.width, blocker.height);

        context.fillStyle = "#f3b84b";
        context.fillRect(blocker.x + 5, blocker.y + 5, blocker.width - 10, 5);

        context.fillStyle = "#fff0bc";
        context.font = "bold 15px Segoe UI, sans-serif";
        context.textAlign = "center";
        context.fillText("!", blocker.x + blocker.width / 2, blocker.y + 24);
    });
}

// Draw each product above the belt so its movement is easy to follow.
function drawProducts() {
    products.forEach(function (product) {
        const productColors = {
            unprocessed: "#f3b84b",
            processing: "#fff0bc",
            assembled: "#71d6a5",
            pressed: "#72b9dd"
        };
        const productMarks = {
            processing: "!",
            assembled: "A",
            pressed: "P"
        };

        context.fillStyle = productColors[product.processingState] || productColors.unprocessed;
        context.fillRect(product.x, product.y, product.width, product.height);

        context.strokeStyle = product.state === "blocked"
            ? "#ff6b5b"
            : product.state === "processing"
                ? "#ffffff"
                : "#263943";
        context.lineWidth = 2;
        context.strokeRect(product.x, product.y, product.width, product.height);

        const mark = productMarks[product.processingState];
        if (mark) {
            context.fillStyle = "#263943";
            context.font = "bold 13px Segoe UI, sans-serif";
            context.textAlign = "center";
            context.fillText(mark, product.x + product.width / 2, product.y + 17);
        } else {
            context.fillStyle = "#fff0bc";
            context.fillRect(product.x + 5, product.y + 5, 6, 6);
        }

        // The small trail above each product shows every completed operation in order.
        if (product.processingHistory.length > 0) {
            const historyLabel = product.processingHistory.map(function (entry) {
                return entry.operation === "assembled" ? "A" : "P";
            }).join(">");

            context.fillStyle = "#f3f5f7";
            context.font = "bold 7px Segoe UI, sans-serif";
            context.textAlign = "center";
            context.fillText(historyLabel, product.x + product.width / 2, product.y - 2);
        }
    });
}

// Add simple, static machine illustrations to two of the future placement slots.
function drawPlaceholderMachines() {
    const tutorialTarget = getTutorialPlacementTarget();

    machines.forEach(function (machine) {
        const isProcessing = machine.activeProductId !== null;

        // Machine body and front panel.
        context.fillStyle = machine.color;
        context.fillRect(machine.x, machine.y, 122, 72);
        context.strokeStyle = "#263943";
        context.lineWidth = 2;
        context.strokeRect(machine.x, machine.y, 122, 72);

        context.fillStyle = "#263943";
        context.fillRect(machine.x + 12, machine.y + 16, 42, 34);

        context.fillStyle = "#f3f5f7";
        context.fillRect(machine.x + 20, machine.y + 24, 26, 18);

        // Top housing, indicator lights, and feet give each placeholder a machine-like shape.
        context.fillStyle = "#d8e0dc";
        context.fillRect(machine.x + 64, machine.y - 12, 42, 20);
        context.fillStyle = "#40535b";
        context.fillRect(machine.x + 70, machine.y - 7, 30, 10);

        context.fillStyle = isProcessing ? "#fff0bc" : "#8bc98f";
        context.beginPath();
        context.arc(machine.x + 110, machine.y + 12, 4, 0, Math.PI * 2);
        context.fill();

        context.fillStyle = "#18252c";
        context.fillRect(machine.x + 14, machine.y + 72, 12, 7);
        context.fillRect(machine.x + 96, machine.y + 72, 12, 7);

        context.fillStyle = "#ffffff";
        context.font = "bold 11px Segoe UI, sans-serif";
        context.textAlign = "center";
        context.fillText(machine.name, machine.x + 61, machine.y + 64);

        // Mark the machine requested by the current placement tutorial step.
        if (tutorialTarget && tutorialTarget.machine === machine) {
            context.strokeStyle = tutorialTarget.isComplete ? "#a8d7a8" : "#62dbe8";
            context.lineWidth = 4;
            context.setLineDash(tutorialTarget.isComplete ? [] : [8, 4]);
            context.strokeRect(machine.x - 8, machine.y - 20, 138, 106);
            context.setLineDash([]);
        }

        // A bright outline and label show which machine is processing a product.
        if (isProcessing) {
            context.strokeStyle = "#fff0bc";
            context.lineWidth = 3;
            context.strokeRect(machine.x - 3, machine.y - 15, 128, 96);

            context.fillStyle = "#fff0bc";
            context.font = "bold 10px Segoe UI, sans-serif";
            context.fillText(
                machine.processingResult === "assembled" ? "ASSEMBLING" : "PRESSING",
                machine.x + 61,
                machine.y - 18
            );
        }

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

// Center a machine in its slot while leaving room for the slot label at the bottom.
function getMachineSlotPosition(slot) {
    return {
        x: slot.x + (slot.width - MACHINE_WIDTH) / 2,
        y: slot.y + 20
    };
}

// Find the closest slot to the machine's current top-left position.
function findNearestProductionSlot(machine) {
    let nearestSlot = null;

    productionSlots.forEach(function (slot, index) {
        const targetPosition = getMachineSlotPosition(slot);
        const distanceX = machine.x - targetPosition.x;
        const distanceY = machine.y - targetPosition.y;
        const distance = Math.sqrt(distanceX * distanceX + distanceY * distanceY);

        if (!nearestSlot || distance < nearestSlot.distance) {
            nearestSlot = {
                slot: slot,
                index: index,
                position: targetPosition,
                distance: distance
            };
        }
    });

    return nearestSlot;
}

// Snap to the closest slot only when it is close enough and not owned by another machine.
function placeMachineInNearestSlot(machine) {
    const nearest = findNearestProductionSlot(machine);
    if (
        !nearest ||
        nearest.distance > SLOT_SNAP_DISTANCE ||
        (nearest.slot.occupiedBy && nearest.slot.occupiedBy !== machine)
    ) {
        return false;
    }

    nearest.slot.occupiedBy = machine;
    machine.slotIndex = nearest.index;
    machine.x = nearest.position.x;
    machine.y = nearest.position.y;
    machine.lastValidX = machine.x;
    machine.lastValidY = machine.y;
    return true;
}

// Restore the slot and exact position that the machine had before this drag.
function restoreMachineToPreviousPosition(machine) {
    machine.x = dragStartX;
    machine.y = dragStartY;
    machine.lastValidX = dragStartX;
    machine.lastValidY = dragStartY;

    if (dragStartSlotIndex !== null) {
        machine.slotIndex = dragStartSlotIndex;
        productionSlots[dragStartSlotIndex].occupiedBy = machine;
    }
}

// Select a machine on canvas press and remember where it was grabbed.
function handleCanvasMouseDown(event) {
    if (isGameEnded() || event.button !== 0) {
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
    dragStartX = selectedMachine.x;
    dragStartY = selectedMachine.y;
    dragStartSlotIndex = selectedMachine.slotIndex;

    // Free the starting slot while dragging; it is reclaimed if placement fails.
    const startingSlot = productionSlots[dragStartSlotIndex];
    if (startingSlot && startingSlot.occupiedBy === selectedMachine) {
        startingSlot.occupiedBy = null;
    }

    canvas.style.cursor = "grabbing";
    event.preventDefault();
}

// Update the selected machine while the mouse is held, even outside the canvas.
function handleWindowMouseMove(event) {
    if (isGameEnded()) {
        return;
    }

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
    if (isGameEnded()) {
        return;
    }

    if (event.button !== 0) {
        return;
    }

    if (isDraggingMachine && selectedMachine) {
        if (!placeMachineInNearestSlot(selectedMachine)) {
            restoreMachineToPreviousPosition(selectedMachine);
        }
    }

    isDraggingMachine = false;
    dragStartSlotIndex = null;

    const position = getCanvasCoordinates(event);
    if (event.target === canvas && position) {
        canvas.style.cursor = getMachineAtPosition(position) ? "grab" : "default";
    } else {
        canvas.style.cursor = "default";
    }
}

// Cancel safely if the browser window loses focus during a drag.
function cancelMachineDrag() {
    if (isDraggingMachine && selectedMachine) {
        restoreMachineToPreviousPosition(selectedMachine);
    }

    isDraggingMachine = false;
    dragStartSlotIndex = null;
    canvas.style.cursor = "default";
}

// Register canvas selection and window-level drag continuation/release handlers.
function setupMachineInteraction() {
    canvas.addEventListener("mousedown", handleCanvasMouseDown);
    canvas.addEventListener("dragstart", function (event) {
        event.preventDefault();
    });
    window.addEventListener("mousemove", handleWindowMouseMove);
    window.addEventListener("mouseup", handleWindowMouseUp);
    window.addEventListener("blur", cancelMachineDrag);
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
    context.font = "bold 11px Segoe UI, sans-serif";
    context.fillText(label, x + cardWidth / 2, cardY + 19);

    context.fillStyle = valueColor;
    context.font = "bold 20px Segoe UI, sans-serif";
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

    const timerLabel = gameState.level === 2
        ? formatTime(gameState.timeRemainingSeconds)
        : "--:--";
    const timerTitle = gameState.level === 2 ? "TIME REMAINING" : "TIME (NO LIMIT)";
    const timerColor = gameState.level === 2 ? "#f3b84b" : "#afbdc9";
    drawHudCard(timerTitle, timerLabel, 690, timerColor);
}

// Keep terminal results visible while all gameplay updates are stopped.
function isGameEnded() {
    return gameState.status === "Won" || gameState.status === "Game Over";
}

function finishGame(result) {
    if (isGameEnded() || gameState.level !== 2) {
        return;
    }

    gameState.status = result === "win" ? "Won" : "Game Over";
    gameResult.className = result === "win"
        ? "game-result game-result--win"
        : "game-result game-result--loss";
    gameResultTitle.textContent = result === "win" ? "YOU WIN!" : "GAME OVER";
    gameResultMessage.textContent = result === "win"
        ? "You completed the Level 2 order before time ran out."
        : "The countdown reached zero before the order was complete.";
    gameResultScore.textContent = "FINAL SCORE: " + gameState.score;
    gameResult.hidden = false;

    cancelMachineDrag();
}

// Restore the starting machine slots and blocker positions for a fresh level attempt.
function resetFactoryLayout() {
    productionSlots.forEach(function (slot) {
        slot.occupiedBy = null;
    });

    machines.forEach(function (machine) {
        const initialState = initialMachineStates.find(function (state) {
            return state.id === machine.id;
        });

        machine.x = initialState.x;
        machine.y = initialState.y;
        machine.slotIndex = initialState.slotIndex;
        machine.lastValidX = initialState.x;
        machine.lastValidY = initialState.y;
        machine.activeProductId = null;
        productionSlots[initialState.slotIndex].occupiedBy = machine;
    });

    movingBlockers.forEach(function (blocker, index) {
        blocker.x = initialBlockerStates[index].x;
        blocker.direction = initialBlockerStates[index].direction;
    });
}

// Restart the selected level without creating another animation-frame loop.
function restartCurrentLevel() {
    const levelToRestart = gameState.level;

    cancelMachineDrag();
    resetFactoryLayout();

    gameState.level = levelToRestart;
    gameState.score = 0;
    gameState.status = levelToRestart === 2 ? "Playing" : "Ready";
    gameState.timeRemainingSeconds = levelToRestart === 2
        ? LEVEL_TWO_TIME_LIMIT_SECONDS
        : null;

    generateOrder();
    resetProductLine();
    previousFrameTimestamp = null;
    levelTwoTimerTimestamp = null;

    selectedMachine = null;
    isDraggingMachine = false;
    dragOffsetX = 0;
    dragOffsetY = 0;
    dragStartX = 0;
    dragStartY = 0;
    dragStartSlotIndex = null;
    canvas.style.cursor = "default";

    tutorialStepIndex = 0;
    tutorialWaitingForAction = false;
    tutorialActionComplete = false;
    tutorialIsActive = levelToRestart === 1;

    gameResult.className = "game-result";
    gameResultTitle.textContent = "";
    gameResultMessage.textContent = "";
    gameResultScore.textContent = "";
    gameResult.hidden = true;

    renderTutorialStep();
    spawnProduct();
}

// Show whole remaining seconds in a consistent minutes-and-seconds format.
function formatTime(timeInSeconds) {
    const wholeSeconds = Math.ceil(timeInSeconds);
    const minutes = Math.floor(wholeSeconds / 60);
    const seconds = wholeSeconds % 60;
    const minuteText = minutes < 10 ? "0" + minutes : String(minutes);
    const secondText = seconds < 10 ? "0" + seconds : String(seconds);

    return minuteText + ":" + secondText;
}

// Begin Level 2 only after the player completes the Level 1 tutorial and order.
function startLevelTwo() {
    generateOrder();
    resetProductLine();
    gameState.level = 2;
    gameState.status = "Playing";
    gameState.timeRemainingSeconds = LEVEL_TWO_TIME_LIMIT_SECONDS;
    levelTwoTimerTimestamp = null;
    tutorialIsActive = false;
    renderTutorialStep();
    spawnProduct();
}

// Use the full frame timestamp for an accurate timer, independent of capped product movement.
function updateLevelTwoTimer(timestamp) {
    if (
        gameState.level !== 2 ||
        gameState.status !== "Playing" ||
        document.hidden
    ) {
        levelTwoTimerTimestamp = null;
        return;
    }

    if (levelTwoTimerTimestamp !== null) {
        const elapsedSeconds = (timestamp - levelTwoTimerTimestamp) / 1000;
        gameState.timeRemainingSeconds = Math.max(
            0,
            gameState.timeRemainingSeconds - elapsedSeconds
        );

        if (gameState.timeRemainingSeconds === 0) {
            finishGame(
                currentOrder.completedQuantity >= currentOrder.requiredQuantity
                    ? "win"
                    : "lose"
            );
        }
    }

    levelTwoTimerTimestamp = timestamp;
}

// Avoid counting time while the browser tab is hidden and animation frames are suspended.
document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
        levelTwoTimerTimestamp = null;
    }
});

// Render the current order values; new orders appear on the next game-loop draw.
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
    context.font = "bold 15px Segoe UI, sans-serif";
    context.textAlign = "left";
    context.fillText("CURRENT ORDER", panelX + 20, panelY + 21);

    const details = [
        { label: "PRODUCT", value: currentOrder.productName, color: "#f3f5f7" },
        {
            label: "REQUIRED QUANTITY",
            value: currentOrder.requiredQuantity + " units",
            color: "#f3f5f7"
        },
        {
            label: "COMPLETED QUANTITY",
            value: currentOrder.completedQuantity + " units",
            color: "#f3b84b"
        }
    ];

    details.forEach(function (detail, index) {
        const detailX = panelX + 18 + index * 262;
        const detailY = panelY + 39;

        context.fillStyle = "#344b55";
        context.fillRect(detailX, detailY, 246, 57);

        context.fillStyle = "#afbdc9";
        context.font = "bold 10px Segoe UI, sans-serif";
        context.textAlign = "left";
        context.fillText(detail.label, detailX + 12, detailY + 17);

        context.fillStyle = detail.color;
        context.font = "bold 15px Segoe UI, sans-serif";
        context.fillText(detail.value, detailX + 12, detailY + 41);
    });
}

// Update the step count and mark each tutorial milestone as current, complete, or pending.
function renderTutorialProgress() {
    const step = tutorialSteps[tutorialStepIndex];
    const totalSteps = tutorialProgressItems.length;
    const completedCount = tutorialProgressItems.filter(function (item) {
        return item.stepIndex < tutorialStepIndex ||
            (item.stepIndex === tutorialStepIndex && tutorialActionComplete);
    }).length;
    const currentItemIndex = tutorialProgressItems.findIndex(function (item) {
        return item.stepIndex === tutorialStepIndex;
    });

    if (completedCount === totalSteps) {
        tutorialProgressLabel.textContent = totalSteps + " OF " + totalSteps + " STEPS COMPLETE";
    } else if (currentItemIndex === -1) {
        tutorialProgressLabel.textContent = completedCount + " OF " + totalSteps + " STEPS COMPLETE";
    } else {
        tutorialProgressLabel.textContent =
            "STEP " + (currentItemIndex + 1) + " OF " + totalSteps +
            " | " + completedCount + " COMPLETE";
    }

    tutorialProgressItems.forEach(function (item, index) {
        const isComplete = item.stepIndex < tutorialStepIndex ||
            (item.stepIndex === tutorialStepIndex && tutorialActionComplete);
        const isCurrent = item.stepIndex === tutorialStepIndex;

        item.element.className = "tutorial__progress-item";
        if (isComplete) {
            item.element.className += " is-complete";
        }
        if (isCurrent) {
            item.element.className += " is-current";
        } else if (!isComplete) {
            item.element.className += " is-pending";
        }

        item.element.textContent = isComplete ? "✓" : String(index + 1);
        item.element.setAttribute(
            "aria-label",
            item.label + (isComplete ? ", completed" : isCurrent ? ", current step" : ", pending")
        );

        if (isCurrent) {
            item.element.setAttribute("aria-current", "step");
        } else {
            item.element.removeAttribute("aria-current");
        }
    });
}

// Show the current tutorial step and whether the player should act or continue.
function renderTutorialStep() {
    if (!tutorialIsActive) {
        restartLevelOneButton.hidden = true;
        tutorialPanel.hidden = true;
        return;
    }

    const step = tutorialSteps[tutorialStepIndex];
    restartLevelOneButton.hidden = step.kind !== "complete";
    const currentItemIndex = tutorialProgressItems.findIndex(function (item) {
        return item.stepIndex === tutorialStepIndex;
    });

    tutorialStepLabel.textContent = currentItemIndex === -1
        ? "LEVEL 1 TRAINING"
        : "LEVEL 1 TRAINING - STEP " + (currentItemIndex + 1) +
            " OF " + tutorialProgressItems.length;
    tutorialTitle.textContent = step.title;
    tutorialInstruction.textContent = tutorialActionComplete && step.successMessage
        ? step.successMessage
        : step.instruction;
    tutorialButton.textContent = tutorialActionComplete
        ? (step.continueButton || "Continue")
        : step.buttonText;
    renderTutorialProgress();
    tutorialPanel.hidden = false;
}

// Advance tutorial steps, begin actions, or enter Level 2 after training is complete.
function handleTutorialButtonClick() {
    if (!tutorialIsActive) {
        return;
    }

    const step = tutorialSteps[tutorialStepIndex];

    if (step.kind === "complete") {
        startLevelTwo();
        return;
    }

    if (step.kind === "info" || tutorialActionComplete) {
        tutorialStepIndex += 1;
        tutorialActionComplete = false;
        tutorialWaitingForAction = false;
        renderTutorialStep();
        return;
    }

    // Hide the instruction while the player uses the canvas to complete the step.
    tutorialWaitingForAction = true;
    tutorialPanel.hidden = true;
}

// Check tutorial actions against the live machine and order state.
function checkTutorialProgress() {
    if (!tutorialIsActive || !tutorialWaitingForAction) {
        return;
    }

    const step = tutorialSteps[tutorialStepIndex];
    let stepIsComplete = false;

    if (step.kind === "machine") {
        const machine = machines.find(function (item) {
            return item.id === step.machineId;
        });
        const targetSlot = productionSlots[step.targetSlotIndex];

        stepIsComplete = machine &&
            machine.slotIndex === step.targetSlotIndex &&
            targetSlot.occupiedBy === machine;
    } else if (step.kind === "first-product") {
        stepIsComplete = currentOrder.completedQuantity >= 1;
    } else if (step.kind === "complete-order") {
        stepIsComplete = currentOrder.completedQuantity >= currentOrder.requiredQuantity;
    }

    if (stepIsComplete) {
        tutorialWaitingForAction = false;
        tutorialActionComplete = true;
        renderTutorialStep();
    }
}

function setupTutorial() {
    tutorialButton.addEventListener("click", handleTutorialButtonClick);
    restartLevelOneButton.addEventListener("click", restartCurrentLevel);
    renderTutorialStep();
}

function setupGameResultControls() {
    restartButton.addEventListener("click", restartCurrentLevel);
}

// Draw every layer in order so the background stays behind the factory floor.
function drawScene() {
    drawFactoryBackground();
    drawHud();
    drawCurrentOrderPanel();
    drawProductionSlots();
    drawConveyorBelt();
    drawMovingBlockers();
    drawProducts();
    drawPlaceholderMachines();
}

// Update product positions using frame time, then redraw the complete game scene.
function gameLoop(timestamp) {
    const deltaTime = previousFrameTimestamp === null
        ? 0
        : Math.min((timestamp - previousFrameTimestamp) / 1000, MAX_FRAME_DELTA);
    previousFrameTimestamp = timestamp;

    if (!isGameEnded()) {
        updateLevelTwoTimer(timestamp);

        if (!isGameEnded()) {
            updateMovingBlockers(deltaTime);
            updateProducts(deltaTime);
            checkTutorialProgress();
        }
    }

    drawScene();
    window.requestAnimationFrame(gameLoop);
}

// Start the game only when the browser provided a usable 2D context.
if (context) {
    setupMachineInteraction();
    setupTutorial();
    setupGameResultControls();
    spawnProduct();
    window.requestAnimationFrame(gameLoop);
} else {
    console.error("Factory Manager could not get a 2D canvas context.");
}
