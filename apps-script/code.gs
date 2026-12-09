/***************************************
 * CONFIGURATION
 ***************************************/

const CONFIG = {
  SUMMARY_SHEET: "Summary",
  ORDERS_SHEET: "Orders",
  DETAILS_SHEET: "Order Details",

  PRODUCT_START_ROW: 21,
  PRODUCT_END_ROW: 24,

  ORDER_HEADERS: [
    "Order ID",
    "Time",
    "Name",
    "Items",
    "Subtotal",
    "Cash Paid",
    "Cash Change",
    "50k Vouchers Used",
    "10k Vouchers Used",
    "Total Voucher Value",
    "Voucher Return",
    "Total Payment Value"
  ],

  DETAILS_HEADERS: [
    "Order ID",
    "Product Name",
    "Quantity",
    "Unit Price",
    "Total"
  ]
};


/***************************************
 * HTTP GET
 * Actions:
 * - getProducts
 * - checkOrder
 ***************************************/

function doGet(e) {
  const action = e.parameter.action;
  const callback = e.parameter.prefix;

  let result;

  try {
    if (action === "getProducts") {
      result = getProducts();

    } else if (action === "checkOrder") {
      result = checkOrder(e.parameter.orderId);

    } else {
      result = {
        success: false,
        message: "Unknown GET action"
      };
    }

  } catch (error) {
    result = {
      success: false,
      message: error.message
    };
  }

  const json = JSON.stringify(result);

  // JSONP response for browser cross-origin GET requests.
  if (callback) {
    if (!/^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(callback)) {
      return ContentService.createTextOutput(
        "Invalid callback"
      );
    }

    return ContentService
      .createTextOutput(callback + "(" + json + ");")
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }

  return ContentService
    .createTextOutput(json)
    .setMimeType(ContentService.MimeType.JSON);
}


/***************************************
 * HTTP POST
 * Action:
 * - submitOrder
 ***************************************/

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);

    if (data.action !== "submitOrder") {
      throw new Error("Unknown POST action");
    }

    const result = submitOrder(data.order);

    return ContentService
      .createTextOutput(JSON.stringify(result))
      .setMimeType(ContentService.MimeType.JSON);

  } catch (error) {
    return ContentService
      .createTextOutput(JSON.stringify({
        success: false,
        message: error.message
      }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}


/***************************************
 * GET PRODUCTS
 * Reads Summary!A21:C24
 ***************************************/

function getProducts() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  const sheet = ss.getSheetByName(
    CONFIG.SUMMARY_SHEET
  );

  if (!sheet) {
    throw new Error("Summary sheet not found");
  }

  const range = sheet.getRange(
    CONFIG.PRODUCT_START_ROW,
    1,
    CONFIG.PRODUCT_END_ROW -
      CONFIG.PRODUCT_START_ROW + 1,
    3
  );

  const values = range.getValues();

  const products = values.map((row, index) => ({
    id: CONFIG.PRODUCT_START_ROW + index,
    name: row[0],
    sold: Number(row[1]) || 0,
    price: Number(row[2]) || 0
  }));

  return {
    success: true,
    products: products
  };
}


/***************************************
 * CHECK WHETHER AN ORDER EXISTS
 * Used to verify POST submissions.
 ***************************************/

function checkOrder(orderId) {
  if (!orderId) {
    throw new Error("Missing order ID");
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(
    CONFIG.ORDERS_SHEET
  );

  if (!sheet) {
    throw new Error("Orders sheet not found");
  }

  const lastRow = sheet.getLastRow();

  if (lastRow < 2) {
    return { success: true, found: false };
  }

  const ids = sheet
    .getRange(2, 1, lastRow - 1, 1)
    .getValues()
    .flat();

  const found = ids.includes(orderId);

  return {
    success: true,
    found: found
  };
}


/***************************************
 * SUBMIT ORDER
 ***************************************/

function submitOrder(order) {
  if (!order || typeof order !== "object") {
    throw new Error("Invalid order data");
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();

  const summarySheet = ss.getSheetByName(
    CONFIG.SUMMARY_SHEET
  );

  const ordersSheet = ss.getSheetByName(
    CONFIG.ORDERS_SHEET
  );

  if (!summarySheet || !ordersSheet) {
    throw new Error("Required spreadsheet tab missing");
  }

  // Basic validation

  const orderId = String(order.orderId || "");

  if (!/^[a-zA-Z0-9-]{1,60}$/.test(orderId)) {
    throw new Error("Invalid order ID");
  }

  // Prevent duplicate submissions
  if (checkOrder(orderId).found) {
    return {
      success: true,
      orderId: orderId,
      message: "Order already recorded"
    };
  }

  const orderName = String(order.orderName || "").trim();

  if (!orderName || orderName.length > 100) {
    throw new Error("Invalid order name");
  }

  if (!Array.isArray(order.items) || order.items.length === 0) {
    throw new Error("No items in order");
  }

  // Read current product data
  const productData = summarySheet
    .getRange(
      CONFIG.PRODUCT_START_ROW,
      1,
      CONFIG.PRODUCT_END_ROW -
        CONFIG.PRODUCT_START_ROW + 1,
      3
    )
    .getValues();

  const products = {};

  productData.forEach((row, index) => {
    const rowNumber = CONFIG.PRODUCT_START_ROW + index;

    products[rowNumber] = {
      name: String(row[0]),
      sold: Number(row[1]) || 0,
      price: Number(row[2])
    };
  });

  // Validate items and calculate subtotal

  const purchasedItems = [];
  let subtotal = 0;

  const seenIds = new Set();

  order.items.forEach(item => {
    const id = Number(item.id);
    const quantity = Number(item.quantity);

    if (
      !Number.isInteger(id) ||
      !products[id] ||
      seenIds.has(id)
    ) {
      throw new Error("Invalid or duplicate product");
    }

    seenIds.add(id);

    if (
      !Number.isInteger(quantity) ||
      quantity <= 0 ||
      quantity > 10000
    ) {
      throw new Error("Invalid product quantity");
    }

    const product = products[id];

    if (
      !product.name ||
      !Number.isSafeInteger(product.price) ||
      product.price <= 0
    ) {
      throw new Error("Invalid product information");
    }

    const total = product.price * quantity;

    subtotal += total;

    purchasedItems.push({
      id: id,
      name: product.name,
      quantity: quantity,
      price: product.price,
      total: total
    });
  });

  // Voucher and cash calculations

  const cashPaid = Number(order.cashPaid);
  const voucher50k = Number(order.voucher50k);
  const voucher10k = Number(order.voucher10k);

  if (
    !Number.isSafeInteger(cashPaid) ||
    cashPaid < 0 ||
    !Number.isSafeInteger(voucher50k) ||
    voucher50k < 0 ||
    !Number.isSafeInteger(voucher10k) ||
    voucher10k < 0
  ) {
    throw new Error("Invalid payment values");
  }

  const voucherValue =
    voucher50k * 50000 +
    voucher10k * 10000;

  const cashDue = Math.max(
    0,
    subtotal - voucherValue
  );

  const cashChange = Math.max(
    0,
    cashPaid - cashDue
  );

  const voucherReturn = Math.max(
    0,
    voucherValue - subtotal
  );

  if (cashPaid < cashDue) {
    throw new Error("Insufficient payment");
  }

  // Voucher return must be possible using
  // available Rp10,000 denominations.

  if (voucherReturn % 10000 !== 0) {
    throw new Error(
      "Voucher return must be divisible by Rp10,000"
    );
  }

  const totalPaymentValue =
    cashPaid + voucherValue;

  // Prepare Orders sheet

  let detailsSheet = ss.getSheetByName(
    CONFIG.DETAILS_SHEET
  );

  if (!detailsSheet) {
    detailsSheet = ss.insertSheet(
      CONFIG.DETAILS_SHEET
    );

    detailsSheet
      .getRange(1, 1, 1, CONFIG.DETAILS_HEADERS.length)
      .setValues([CONFIG.DETAILS_HEADERS]);
  }

  // Check again before writing
  if (checkOrder(orderId).found) {
    return {
      success: true,
      orderId: orderId,
      message: "Order already recorded"
    };
  }

  const itemsDescription = purchasedItems
    .map(item =>
      `${item.name} x ${item.quantity}`
    )
    .join(", ");

  const orderRow = [
    orderId,
    new Date(),
    orderName,
    itemsDescription,
    subtotal,
    cashPaid,
    cashChange,
    voucher50k,
    voucher10k,
    voucherValue,
    voucherReturn,
    totalPaymentValue
  ];

  // Record main order

  ordersSheet.appendRow(orderRow);

  // Record individual products

  const detailRows = purchasedItems.map(item => [
    orderId,
    item.name,
    item.quantity,
    item.price,
    item.total
  ]);

  detailsSheet
    .getRange(
      detailsSheet.getLastRow() + 1,
      1,
      detailRows.length,
      CONFIG.DETAILS_HEADERS.length
    )
    .setValues(detailRows);

  // Increment quantity sold in Summary!B22:B26

  purchasedItems.forEach(item => {
    const currentSold = products[item.id].sold;

    summarySheet
      .getRange(item.id, 2)
      .setValue(currentSold + item.quantity);
  });

  SpreadsheetApp.flush();

  return {
    success: true,
    orderId: orderId,
    message: "Order successfully recorded",
    subtotal: subtotal,
    cashChange: cashChange,
    voucherReturn: voucherReturn
  };
}
