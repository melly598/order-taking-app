/***************************************
 * JSONP REQUEST
 ***************************************/

function jsonpRequest(params) {

    return new Promise((resolve, reject) => {

        const callbackName =
            "__orderCallback_" +
            Date.now() +
            "_" +
            Math.random().toString(36).slice(2);

        const script = document.createElement("script");

        const timeout = setTimeout(() => {
            cleanup();
            reject(new Error("Request timed out"));
        }, 15000);


        function cleanup() {

            clearTimeout(timeout);

            delete window[callbackName];

            if (script.parentNode) {
                script.parentNode.removeChild(script);
            }
        }


        window[callbackName] = function(data) {

            cleanup();

            if (!data || data.success !== true) {
                reject(
                    new Error(
                        data?.message || "Request failed"
                    )
                );

                return;
            }

            resolve(data);
        };


        const query = new URLSearchParams({
            ...params,
            prefix: callbackName
        });

        script.src =
            CONFIG.API_URL + "?" + query.toString();

        script.onerror = function() {
            cleanup();

            reject(
                new Error("Could not connect to Google Apps Script")
            );
        };

        document.body.appendChild(script);

    });
}


/***************************************
 * GET PRODUCTS
 ***************************************/

async function getProducts() {

    const response = await jsonpRequest({
        action: "getProducts"
    });

    return response.products;
}


/***************************************
 * CHECK ORDER
 ***************************************/

async function checkOrder(orderId) {

    const response = await jsonpRequest({
        action: "checkOrder",
        orderId: orderId
    });

    return response.found;
}


/***************************************
 * SUBMIT ORDER
 ***************************************/

async function submitOrder(order) {

    const payload = {
        action: "submitOrder",
        order: order
    };


    // POST using no-cors.
    // The browser cannot read this response.
    // We verify the result separately using JSONP.

    await fetch(CONFIG.API_URL, {

        method: "POST",

        mode: "no-cors",

        headers: {
            "Content-Type": "text/plain;charset=utf-8"
        },

        body: JSON.stringify(payload)

    });


    // Wait and check whether the order exists.
    // Retry in case Google Sheets needs time to update.

    for (let attempt = 0; attempt < 10; attempt++) {

        await new Promise(resolve =>
            setTimeout(resolve, 1000)
        );

        try {

            const found = await checkOrder(order.orderId);

            if (found) {
                return {
                    success: true,
                    orderId: order.orderId
                };
            }

        } catch (error) {

            // Continue retrying.

        }

    }


    throw new Error(
        "Could not verify the order. Check the Orders sheet before trying again."
    );
}
