/***************************************
 * APPLICATION STATE
 ***************************************/

let products = [];

let quantities = {};


/***************************************
 * DOM ELEMENTS
 ***************************************/

const productGrid = document.getElementById("productGrid");

const orderNameInput = document.getElementById("orderName");

const cashPaidInput = document.getElementById("cashPaid");

const voucher50kInput = document.getElementById("voucher50k");

const voucher10kInput = document.getElementById("voucher10k");

const submitButton = document.getElementById("submitOrder");

const messageBox = document.getElementById("message");


/***************************************
 * FORMATTING
 ***************************************/

function formatRupiah(value) {

    return new Intl.NumberFormat("id-ID", {

        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0

    }).format(value);

}


/***************************************
 * LOAD PRODUCTS
 ***************************************/

async function loadProducts() {

    productGrid.innerHTML =
        '<p class="loading">Loading products...</p>';

    try {

        products = await getProducts();

        products.forEach(product => {

            if (quantities[product.id] === undefined) {
                quantities[product.id] = 0;
            }

        });

        renderProducts();

        updateCalculations();

    } catch (error) {

        productGrid.innerHTML =
            '<p class="error">Failed to load products. Check your connection and Apps Script URL.</p>';

        console.error(error);

    }

}


/***************************************
 * RENDER PRODUCT CARDS
 ***************************************/

function renderProducts() {

    productGrid.innerHTML = "";

    products.forEach((product, index) => {

        const card = document.createElement("div");

        card.className = "product-card";


        // Product image

        const image = document.createElement("img");

        image.src = `assets/item${index + 1}.jpg`;

        image.alt = product.name;

        image.className = "product-image";


        image.onerror = function() {

            image.style.display = "none";

        };


        // Product information

        const info = document.createElement("div");

        info.className = "product-info";


        const name = document.createElement("h3");

        name.textContent = product.name;


        const price = document.createElement("p");

        price.className = "product-price";

        price.textContent = formatRupiah(product.price);


        const sold = document.createElement("p");

        sold.className = "product-sold";

        sold.textContent = `Sold: ${product.sold}`;


        // Quantity controls

        const controls = document.createElement("div");

        controls.className = "quantity-controls";


        const decrease = document.createElement("button");

        decrease.type = "button";

        decrease.textContent = "−";

        decrease.className = "quantity-button";


        const quantityInput = document.createElement("input");

        quantityInput.type = "number";

        quantityInput.min = "0";

        quantityInput.step = "1";

        quantityInput.max = "10000";

        quantityInput.value = quantities[product.id];

        quantityInput.className = "quantity-input";


        const increase = document.createElement("button");

        increase.type = "button";

        increase.textContent = "+";

        increase.className = "quantity-button";


        decrease.addEventListener("click", () => {

            setQuantity(
                product.id,
                quantities[product.id] - 1
            );

        });


        increase.addEventListener("click", () => {

            setQuantity(
                product.id,
                quantities[product.id] + 1
            );

        });


        quantityInput.addEventListener("input", () => {

            if (quantityInput.value === "") {
                quantities[product.id] = 0;
                updateCalculations();
                return;
            }

            const value = Number(quantityInput.value);

            if (Number.isInteger(value) && value >= 0) {
                quantities[product.id] = Math.min(value, 10000);
                updateCalculations();
            }

        });


        quantityInput.addEventListener("blur", () => {

            setQuantity(
                product.id,
                Number(quantityInput.value) || 0
            );

        });


        controls.append(
            decrease,
            quantityInput,
            increase
        );


        info.append(
            name,
            price,
            sold,
            controls
        );


        card.append(
            image,
            info
        );


        productGrid.appendChild(card);

    });

}


/***************************************
 * CHANGE QUANTITY
 ***************************************/

function setQuantity(id, value) {

    value = Number(value);

    if (!Number.isInteger(value)) {
        value = 0;
    }

    value = Math.max(0, Math.min(10000, value));

    quantities[id] = value;

    renderProducts();

    updateCalculations();

}


/***************************************
 * GET PAYMENT INPUTS
 ***************************************/

function getPaymentInputs() {

    return {

        cashPaid: Number(cashPaidInput.value),

        voucher50k: Number(voucher50kInput.value),

        voucher10k: Number(voucher10kInput.value)

    };

}


/***************************************
 * CALCULATE SUBTOTAL
 ***************************************/

function calculateSubtotal() {

    let subtotal = 0;

    products.forEach(product => {

        const quantity = quantities[product.id] || 0;

        subtotal += product.price * quantity;

    });

    return subtotal;

}


/***************************************
 * UPDATE ORDER SUMMARY
 ***************************************/

function renderOrderSummary() {

    const summary = document.getElementById("orderSummary");

    summary.innerHTML = "";

    const selectedProducts = products.filter(product =>

        quantities[product.id] > 0

    );


    if (selectedProducts.length === 0) {

        const empty = document.createElement("p");

        empty.className = "muted";

        empty.textContent = "No items selected";

        summary.appendChild(empty);

        return;

    }


    selectedProducts.forEach(product => {

        const quantity = quantities[product.id];

        const row = document.createElement("div");

        row.className = "summary-row";


        const description = document.createElement("span");

        description.textContent =
            `${product.name} × ${quantity}`;


        const total = document.createElement("strong");

        total.textContent = formatRupiah(
            product.price * quantity
        );


        row.append(
            description,
            total
        );

        summary.appendChild(row);

    });

}


/***************************************
 * PAYMENT CALCULATIONS
 ***************************************/

function calculatePayment() {

    const subtotal = calculateSubtotal();

    const {
        cashPaid,
        voucher50k,
        voucher10k
    } = getPaymentInputs();


    const voucherValue =
        voucher50k * 50000 +
        voucher10k * 10000;


    const remainingBill = Math.max(
        0,
        subtotal - voucherValue
    );


    const cashChange = Math.max(
        0,
        cashPaid - remainingBill
    );


    const voucherReturn = Math.max(
        0,
        voucherValue - subtotal
    );


    const sufficientPayment =
        cashPaid >= remainingBill;


    const validVoucherReturn =
        voucherReturn % 10000 === 0;


    const validInputs = [
        cashPaid,
        voucher50k,
        voucher10k
    ].every(value =>
        Number.isSafeInteger(value) && value >= 0
    );


    return {

        subtotal,
        cashPaid,
        voucher50k,
        voucher10k,
        voucherValue,
        remainingBill,
        cashChange,
        voucherReturn,

        sufficientPayment,
        validVoucherReturn,
        validInputs,

        isValid:
            subtotal > 0 &&
            sufficientPayment &&
            validVoucherReturn &&
            validInputs

    };

}


/***************************************
 * UPDATE ALL CALCULATIONS
 ***************************************/

function updateCalculations() {

    const result = calculatePayment();


    renderOrderSummary();


    document.getElementById("subtotal").textContent =
        formatRupiah(result.subtotal);


    document.getElementById("voucherValue").textContent =
        formatRupiah(result.voucherValue);


    document.getElementById("remainingBill").textContent =
        formatRupiah(result.remainingBill);


    document.getElementById("cashChange").textContent =
        formatRupiah(result.cashChange);


    document.getElementById("voucherReturn").textContent =
        formatRupiah(result.voucherReturn);


    const status = document.getElementById("paymentStatus");


    if (!result.validInputs) {

        status.textContent = "Invalid input";

        status.style.color = "#dc2626";

    } else if (result.subtotal === 0) {

        status.textContent = "No items";

        status.style.color = "#64748b";

    } else if (!result.sufficientPayment) {

        status.textContent = "Insufficient";

        status.style.color = "#dc2626";

    } else if (!result.validVoucherReturn) {

        status.textContent = "Invalid voucher return";

        status.style.color = "#dc2626";

    } else {

        status.textContent = "Paid";

        status.style.color = "#16a34a";

    }

}


/***************************************
 * DISPLAY MESSAGE
 ***************************************/

function showMessage(message, type) {

    messageBox.textContent = message;

    messageBox.className = `message ${type}`;

}


/***************************************
 * GENERATE ORDER ID
 ***************************************/

function generateOrderId() {

    return "ORD-" +
        Date.now() +
        "-" +
        Math.random().toString(36).slice(2, 8).toUpperCase();

}


/***************************************
 * RESET FORM
 ***************************************/

function resetForm() {

    orderNameInput.value = "";

    cashPaidInput.value = 0;

    voucher50kInput.value = 0;

    voucher10kInput.value = 0;


    products.forEach(product => {

        quantities[product.id] = 0;

    });


    renderProducts();

    updateCalculations();

}


/***************************************
 * SUBMIT ORDER
 ***************************************/

async function handleSubmit() {

    const orderName = orderNameInput.value.trim();

    const payment = calculatePayment();


    if (!orderName) {

        showMessage(
            "Please enter an order name.",
            "error"
        );

        return;

    }


    if (payment.subtotal <= 0) {

        showMessage(
            "Please select at least one product.",
            "error"
        );

        return;

    }


    if (!payment.validInputs) {

        showMessage(
            "Please enter valid payment values.",
            "error"
        );

        return;

    }


    if (!payment.sufficientPayment) {

        showMessage(
            `Insufficient payment. Additional ${formatRupiah(
                payment.remainingBill - payment.cashPaid
            )} required.`,
            "error"
        );

        return;

    }


    if (!payment.validVoucherReturn) {

        showMessage(
            "Voucher return must be divisible by Rp10.000.",
            "error"
        );

        return;

    }


    // Build item list

    const items = products
        .filter(product => quantities[product.id] > 0)
        .map(product => ({

            id: product.id,

            quantity: quantities[product.id]

        }));


    const order = {

        orderId: generateOrderId(),

        orderName: orderName,

        items: items,

        cashPaid: payment.cashPaid,

        voucher50k: payment.voucher50k,

        voucher10k: payment.voucher10k

    };


    const confirmation =

        `Order: ${orderName}\n\n` +

        `Subtotal: ${formatRupiah(payment.subtotal)}\n` +

        `Voucher value: ${formatRupiah(payment.voucherValue)}\n` +

        `Cash paid: ${formatRupiah(payment.cashPaid)}\n` +

        `Cash change: ${formatRupiah(payment.cashChange)}\n` +

        `Voucher return: ${formatRupiah(payment.voucherReturn)}\n\n` +

        "Submit this order?";


    if (!confirm(confirmation)) {
        return;
    }


    submitButton.disabled = true;

    submitButton.textContent = "Submitting...";

    showMessage(
        "Submitting order. Please wait...",
        "loading"
    );


    try {

        const result = await submitOrder(order);


        showMessage(
            `Order successfully recorded! ID: ${result.orderId}`,
            "success"
        );


        resetForm();


        // Refresh sold quantities from Sheets

        await loadProducts();


    } catch (error) {

        console.error(error);

        showMessage(
            error.message,
            "error"
        );

    } finally {

        submitButton.disabled = false;

        submitButton.textContent = "Submit Order";

    }

}


/***************************************
 * EVENT LISTENERS
 ***************************************/

cashPaidInput.addEventListener(
    "input",
    updateCalculations
);

voucher50kInput.addEventListener(
    "input",
    updateCalculations
);

voucher10kInput.addEventListener(
    "input",
    updateCalculations
);


submitButton.addEventListener(
    "click",
    handleSubmit
);


document.getElementById("refreshProducts")
    .addEventListener("click", loadProducts);


/***************************************
 * INITIALIZE APPLICATION
 ***************************************/

loadProducts();
