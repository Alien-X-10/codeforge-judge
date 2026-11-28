const validator = require("validator");

/**
 * Validate registration payload fields and string types.
 */
const validate = (data) => {
    if (!data || typeof data !== "object" || Array.isArray(data)) {
        throw new Error("Invalid request body");
    }

    const mandatoryFields = ["firstName", "lastName", "emailId", "password"];
    const hasAllFields = mandatoryFields.every(
        (key) => typeof data[key] === "string" && data[key].trim().length > 0
    );

    if (!hasAllFields) {
        throw new Error("Some Field Missing");
    }

    const firstName = data.firstName.trim();
    const lastName = data.lastName.trim();
    if (firstName.length < 3 || firstName.length > 20) {
        throw new Error("First name must be between 3 and 20 characters");
    }
    if (lastName.length < 3 || lastName.length > 20) {
        throw new Error("Last name must be between 3 and 20 characters");
    }

    if (!validator.isEmail(data.emailId.trim())) {
        throw new Error("Invalid Email");
    }

    if (!validator.isStrongPassword(data.password)) {
        throw new Error("Weak Password");
    }
};

module.exports = validate;
