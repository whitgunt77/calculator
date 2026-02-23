// app.js

// ----- Step 1: Basic operator functions (testable in console) -----
function add(a, b) { return a + b; }
function subtract(a, b) { return a - b; }
function multiply(a, b) { return a * b; }
function divide(a, b) { return a / b; }

// ----- Step 2: Operate() -----
function operate(operator, a, b) {
    switch (operator) {
        case "+": return add(a, b);
        case "-": return subtract(a, b);
        case "*": return multiply(a, b);
        case "/": return divide(a, b);
        default: return null;
    }
}

// ----- Step 3: Variables for one operation -----
let firstNumber = null;    // number | null
let operator = null;       // string | null
let secondNumber = null;   // number | null

// ----- UI references -----
const displayEl = document.getElementById("display");
const historyEl = document.getElementById("history");
const buttonsWrap = document.querySelector(".buttons");
const decimalBtn = document.querySelector('[data-action="decimal"]');

// ----- State flags -----
let shouldResetDisplayOnNextDigit = false; // after result, start fresh on digit
let errorState = false;

// ----- Display helpers -----
function setDisplay(text) {
    displayEl.textContent = text;
    updateDecimalDisabled();
}

function getDisplay() {
    return displayEl.textContent;
}

function setHistory(text) {
    historyEl.textContent = text;
}

function clearAll() {
    firstNumber = null;
    operator = null;
    secondNumber = null;
    shouldResetDisplayOnNextDigit = false;
    errorState = false;
    setHistory(" ");
    setDisplay("0");
}

function isDisplayShowingNumber() {
    const v = getDisplay();
    return v !== "" && !Number.isNaN(Number(v));
}

// Keep results from overflowing the display
function formatNumber(value) {
    if (value === Infinity || value === -Infinity) return "∞";
    if (Number.isNaN(value)) return "Nope.";

    // If it's basically an integer, show it cleanly
    if (Number.isInteger(value)) return String(value);

    // Round to prevent long decimals, but keep it readable
    // 1) Use a fixed max precision
    const rounded = Number(value.toFixed(10)); // trims floating errors
    let str = String(rounded);

    // 2) If still very long, use scientific-ish reduction
    if (str.length > 12) {
        str = rounded.toPrecision(10);
    }

    // Remove trailing zeros like "2.500000" -> "2.5"
    if (str.includes(".")) {
        str = str.replace(/\.?0+$/, "");
    }

    return str;
}

function updateDecimalDisabled() {
    const v = getDisplay();
    if (!decimalBtn) return;
    decimalBtn.disabled = v.includes(".");
}

// ----- Input handlers -----
function appendDigit(digit) {
    if (errorState) clearAll();

    if (shouldResetDisplayOnNextDigit) {
        setDisplay(digit);
        shouldResetDisplayOnNextDigit = false;
        return;
    }

    const current = getDisplay();

    // prevent leading zeros like 0002
    if (current === "0") {
        setDisplay(digit);
    } else {
        setDisplay(current + digit);
    }
}

function appendDecimal() {
    if (errorState) clearAll();

    if (shouldResetDisplayOnNextDigit) {
        setDisplay("0.");
        shouldResetDisplayOnNextDigit = false;
        return;
    }

    const current = getDisplay();
    if (current.includes(".")) return; // only one decimal allowed

    setDisplay(current + ".");
}

function backspace() {
    if (errorState) {
        clearAll();
        return;
    }

    if (shouldResetDisplayOnNextDigit) {
        // If result is showing, backspace acts like clear current entry
        setDisplay("0");
        shouldResetDisplayOnNextDigit = false;
        return;
    }

    const current = getDisplay();
    if (current.length <= 1) {
        setDisplay("0");
    } else {
        setDisplay(current.slice(0, -1));
    }
}

function chooseOperator(nextOperator) {
    if (errorState) return;

    // If user presses operator right after result, they want to continue chaining.
    // firstNumber already set from previous evaluation.

    // If we don't have a firstNumber yet, set it from display
    if (firstNumber === null) {
        firstNumber = Number(getDisplay());
        operator = nextOperator;
        setHistory(`${formatNumber(firstNumber)} ${symbolForHistory(operator)}`);
        shouldResetDisplayOnNextDigit = true;
        return;
    }

    // If user presses operators consecutively (no new second number typed),
    // do NOT evaluate. Just replace the operator (GOTCHA requirement).
    if (shouldResetDisplayOnNextDigit) {
        operator = nextOperator;
        setHistory(`${formatNumber(firstNumber)} ${symbolForHistory(operator)}`);
        return;
    }

    // Otherwise, we have firstNumber + operator + current display as secondNumber:
    secondNumber = Number(getDisplay());

    // Only evaluate if operator exists and secondNumber is valid
    if (operator !== null && secondNumber !== null) {
        const result = evaluate(firstNumber, operator, secondNumber);
        if (errorState) return;

        firstNumber = result;     // chain result as new firstNumber
        operator = nextOperator;  // set new operator
        secondNumber = null;

        setDisplay(formatNumber(firstNumber));
        setHistory(`${formatNumber(firstNumber)} ${symbolForHistory(operator)}`);
        shouldResetDisplayOnNextDigit = true;
    } else {
        operator = nextOperator;
        setHistory(`${formatNumber(firstNumber)} ${symbolForHistory(operator)}`);
        shouldResetDisplayOnNextDigit = true;
    }
}

function pressEquals() {
    if (errorState) return;

    // If missing operator or first number, do nothing (avoid problems when '=' pressed early)
    if (firstNumber === null || operator === null) return;

    // If '=' pressed right after operator (no second number entered), do nothing
    if (shouldResetDisplayOnNextDigit) return;

    secondNumber = Number(getDisplay());

    const result = evaluate(firstNumber, operator, secondNumber);
    if (errorState) return;

    setHistory(`${formatNumber(firstNumber)} ${symbolForHistory(operator)} ${formatNumber(secondNumber)} =`);
    setDisplay(formatNumber(result));

    // After result: keep result as firstNumber so user can continue chaining
    firstNumber = result;
    operator = null;
    secondNumber = null;
    shouldResetDisplayOnNextDigit = true;
}

function evaluate(a, op, b) {
    // Snarky divide-by-zero handling (and don’t crash)
    if (op === "/" && b === 0) {
        errorState = true;
        setHistory(`${formatNumber(a)} ÷ 0 =`);
        setDisplay("Nice try. 🙃");
        return null;
    }

    const result = operate(op, a, b);
    return result;
}

function symbolForHistory(op) {
    // For pretty history line
    if (op === "/") return "÷";
    if (op === "*") return "×";
    return op;
}

// ----- Click handling (event delegation) -----
buttonsWrap.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;

    const digit = btn.dataset.digit;
    const op = btn.dataset.operator;
    const action = btn.dataset.action;

    if (digit !== undefined) appendDigit(digit);
    else if (op !== undefined) chooseOperator(op);
    else if (action === "equals") pressEquals();
    else if (action === "clear") clearAll();
    else if (action === "decimal") appendDecimal();
    else if (action === "backspace") backspace();
});

// ----- Keyboard support (extra credit) -----
window.addEventListener("keydown", (e) => {
    const key = e.key;

    // digits
    if (key >= "0" && key <= "9") {
        appendDigit(key);
        return;
    }

    // operators
    if (key === "+" || key === "-" || key === "*" || key === "/") {
        chooseOperator(key);
        return;
    }

    // equals: Enter or =
    if (key === "Enter" || key === "=") {
        e.preventDefault();
        pressEquals();
        return;
    }

    // decimal
    if (key === ".") {
        appendDecimal();
        return;
    }

    // backspace
    if (key === "Backspace") {
        backspace();
        return;
    }

    // clear
    if (key === "Escape") {
        clearAll();
    }
});

// ----- Initial state -----
clearAll();

// Quick console test examples (optional):
console.log(add(2, 3), subtract(10, 7), multiply(4, 5), divide(20, 4));
console.log(operate("+", 3, 5), operate("/", 10, 2));