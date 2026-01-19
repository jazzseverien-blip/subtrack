/**
 * SubTrack - Subscription Tracker PWA
 * Main Application JavaScript
 */

// ===================================
// App State & Configuration
// ===================================

const APP_CONFIG = {
    name: 'SubTrack',
    version: '1.0.0',
    storageKey: 'subtrack_data',
    proStatusKey: 'subtrack_pro_status',
    freeLimit: 5 // Maximum subscriptions for free users
};

const appState = {
    subscriptions: [],
    isOnline: navigator.onLine,
    isProUser: false
};

// ===================================
// DOM Elements
// ===================================

const elements = {
    subscriptionsList: document.getElementById('subscriptionsList'),
    addButton: document.getElementById('addButton'),
    offlineIndicator: document.getElementById('offlineIndicator'),
    bottomNavItems: document.querySelectorAll('.bottom-nav__item'),
    // Modal elements
    addModal: document.getElementById('addModal'),
    modalBackdrop: document.getElementById('modalBackdrop'),
    modalClose: document.getElementById('modalClose'),
    addSubscriptionForm: document.getElementById('addSubscriptionForm'),
    cancelBtn: document.getElementById('cancelBtn'),
    // Form inputs
    subName: document.getElementById('subName'),
    subPrice: document.getElementById('subPrice'),
    subBillingCycle: document.getElementById('subBillingCycle'),
    subNextPayment: document.getElementById('subNextPayment'),
    subCategory: document.getElementById('subCategory'),
    // Reminders
    remindersBanner: document.getElementById('remindersBanner'),
    remindersList: document.getElementById('remindersList'),
    dismissReminders: document.getElementById('dismissReminders'),
    // Upgrade modal
    upgradeModal: document.getElementById('upgradeModal'),
    upgradeModalBackdrop: document.getElementById('upgradeModalBackdrop'),
    upgradeModalClose: document.getElementById('upgradeModalClose'),
    upgradeBtn: document.getElementById('upgradeBtn'),
    upgradeLaterBtn: document.getElementById('upgradeLaterBtn'),
    // Subscription limit indicator
    subscriptionLimitIndicator: document.getElementById('subscriptionLimitIndicator'),
    // Screens
    dashboard: document.querySelector('.dashboard'),
    analyticsScreen: document.getElementById('analyticsScreen'),
    settingsScreen: document.getElementById('settingsScreen'),
    // Settings elements
    settingsPlan: document.getElementById('settingsPlan'),
    settingsUpgradeBtn: document.getElementById('settingsUpgradeBtn'),
    settingsSubCount: document.getElementById('settingsSubCount'),
    exportDataBtn: document.getElementById('exportDataBtn'),
    clearDataBtn: document.getElementById('clearDataBtn')
};

// ===================================
// Service Worker Registration
// ===================================

async function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
        try {
            const registration = await navigator.serviceWorker.register('./service-worker.js');
            console.log('ServiceWorker registered successfully:', registration.scope);
            
            // Handle updates
            registration.addEventListener('updatefound', () => {
                const newWorker = registration.installing;
                newWorker.addEventListener('statechange', () => {
                    if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                        console.log('New version available! Refresh to update.');
                    }
                });
            });
        } catch (error) {
            console.error('ServiceWorker registration failed:', error);
        }
    }
}

// ===================================
// Online/Offline Detection
// ===================================

function updateOnlineStatus() {
    appState.isOnline = navigator.onLine;
    
    if (appState.isOnline) {
        elements.offlineIndicator.classList.remove('visible');
    } else {
        elements.offlineIndicator.classList.add('visible');
    }
}

function initOnlineStatusListeners() {
    window.addEventListener('online', updateOnlineStatus);
    window.addEventListener('offline', updateOnlineStatus);
    updateOnlineStatus();
}

// ===================================
// Utilities
// ===================================

/**
 * Generate a UUID v4
 * @returns {string} A unique identifier
 */
function generateUUID() {
    // Use crypto API if available for better randomness
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
        return crypto.randomUUID();
    }
    
    // Fallback implementation
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
        const r = Math.random() * 16 | 0;
        const v = c === 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
}

/**
 * Safely parse JSON with error handling
 * @param {string} jsonString - JSON string to parse
 * @param {*} fallback - Fallback value if parsing fails
 * @returns {*} Parsed object or fallback
 */
function safeJSONParse(jsonString, fallback = null) {
    try {
        return JSON.parse(jsonString);
    } catch (error) {
        console.error('[JSON] Failed to parse:', error);
        return fallback;
    }
}

/**
 * Check if a value is a valid date string
 * @param {string} dateString - Date string to validate
 * @returns {boolean}
 */
function isValidDateString(dateString) {
    if (!dateString || typeof dateString !== 'string') return false;
    const date = new Date(dateString);
    return !isNaN(date.getTime());
}

/**
 * Check if a value is a valid positive number
 * @param {*} value - Value to check
 * @returns {boolean}
 */
function isValidPositiveNumber(value) {
    const num = parseFloat(value);
    return !isNaN(num) && isFinite(num) && num > 0;
}

/**
 * Check if a string is non-empty after trimming
 * @param {*} value - Value to check
 * @returns {boolean}
 */
function isNonEmptyString(value) {
    return typeof value === 'string' && value.trim().length > 0;
}

/**
 * Get today's date as ISO string (YYYY-MM-DD)
 * @returns {string}
 */
function getTodayDateString() {
    return new Date().toISOString().split('T')[0];
}

/**
 * Check if a date is in the past (before today)
 * @param {string} dateString - ISO date string
 * @returns {boolean}
 */
function isDateInPast(dateString) {
    if (!isValidDateString(dateString)) return true;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const targetDate = new Date(dateString);
    targetDate.setHours(0, 0, 0, 0);
    return targetDate < today;
}

// ===================================
// Form Validation
// ===================================

/**
 * Validation error messages
 */
const VALIDATION_MESSAGES = {
    nameRequired: 'Please enter a subscription name',
    priceRequired: 'Please enter a price',
    pricePositive: 'Price must be greater than $0',
    priceInvalid: 'Please enter a valid price',
    dateRequired: 'Please select a payment date',
    dateInvalid: 'Please enter a valid date',
    datePast: 'Payment date cannot be in the past'
};

/**
 * Show validation error on a form field
 * @param {HTMLElement} input - The input element
 * @param {string} message - Error message to display
 */
function showFieldError(input, message) {
    // Remove any existing error
    clearFieldError(input);
    
    // Add error class to input
    input.classList.add('form__input--error');
    
    // Create and insert error message
    const errorEl = document.createElement('span');
    errorEl.className = 'form__error';
    errorEl.textContent = message;
    errorEl.setAttribute('role', 'alert');
    
    // Insert after the input (or input wrapper)
    const parent = input.closest('.form__group');
    if (parent) {
        parent.appendChild(errorEl);
    }
}

/**
 * Clear validation error from a form field
 * @param {HTMLElement} input - The input element
 */
function clearFieldError(input) {
    input.classList.remove('form__input--error');
    
    const parent = input.closest('.form__group');
    if (parent) {
        const existingError = parent.querySelector('.form__error');
        if (existingError) {
            existingError.remove();
        }
    }
}

/**
 * Clear all form errors
 */
function clearAllFormErrors() {
    const errorInputs = document.querySelectorAll('.form__input--error');
    errorInputs.forEach(input => clearFieldError(input));
    
    const errorMessages = document.querySelectorAll('.form__error');
    errorMessages.forEach(el => el.remove());
}

/**
 * Validate subscription form data
 * @param {Object} formData - Form data to validate
 * @returns {Object} { isValid: boolean, errors: Object }
 */
function validateSubscriptionForm(formData) {
    const errors = {};
    
    // Validate name (required, non-empty)
    if (!isNonEmptyString(formData.name)) {
        errors.name = VALIDATION_MESSAGES.nameRequired;
    }
    
    // Validate price (required, must be > 0)
    if (formData.price === '' || formData.price === null || formData.price === undefined) {
        errors.price = VALIDATION_MESSAGES.priceRequired;
    } else if (!isValidPositiveNumber(formData.price)) {
        const num = parseFloat(formData.price);
        if (isNaN(num)) {
            errors.price = VALIDATION_MESSAGES.priceInvalid;
        } else if (num <= 0) {
            errors.price = VALIDATION_MESSAGES.pricePositive;
        }
    }
    
    // Validate date (required, valid, not in past)
    if (!formData.nextPaymentDate) {
        errors.nextPaymentDate = VALIDATION_MESSAGES.dateRequired;
    } else if (!isValidDateString(formData.nextPaymentDate)) {
        errors.nextPaymentDate = VALIDATION_MESSAGES.dateInvalid;
    } else if (isDateInPast(formData.nextPaymentDate)) {
        errors.nextPaymentDate = VALIDATION_MESSAGES.datePast;
    }
    
    return {
        isValid: Object.keys(errors).length === 0,
        errors
    };
}

/**
 * Display validation errors on the form
 * @param {Object} errors - Error object from validateSubscriptionForm
 */
function displayFormErrors(errors) {
    clearAllFormErrors();
    
    if (errors.name && elements.subName) {
        showFieldError(elements.subName, errors.name);
    }
    
    if (errors.price && elements.subPrice) {
        showFieldError(elements.subPrice, errors.price);
    }
    
    if (errors.nextPaymentDate && elements.subNextPayment) {
        showFieldError(elements.subNextPayment, errors.nextPaymentDate);
    }
}

/**
 * Setup real-time validation listeners on form inputs
 */
function setupFormValidationListeners() {
    // Clear error on input
    const inputs = [elements.subName, elements.subPrice, elements.subNextPayment];
    
    inputs.forEach(input => {
        if (input) {
            input.addEventListener('input', () => {
                clearFieldError(input);
            });
            
            // Also clear on focus for better UX
            input.addEventListener('focus', () => {
                clearFieldError(input);
            });
        }
    });
    
    // Set min date to today for date input
    if (elements.subNextPayment) {
        elements.subNextPayment.setAttribute('min', getTodayDateString());
    }
}

// ===================================
// Pro/Free User Management
// ===================================

/**
 * Load Pro status from localStorage
 */
function loadProStatus() {
    try {
        const status = localStorage.getItem(APP_CONFIG.proStatusKey);
        appState.isProUser = status === 'true';
        console.log(`[Pro] User is ${appState.isProUser ? 'Pro' : 'Free'}`);
    } catch (error) {
        console.error('[Pro] Failed to load Pro status:', error);
        appState.isProUser = false;
    }
}

/**
 * Save Pro status to localStorage
 * @param {boolean} isPro
 */
function saveProStatus(isPro) {
    try {
        appState.isProUser = isPro;
        localStorage.setItem(APP_CONFIG.proStatusKey, isPro.toString());
        console.log(`[Pro] Status saved: ${isPro ? 'Pro' : 'Free'}`);
        updateSubscriptionLimitUI();
    } catch (error) {
        console.error('[Pro] Failed to save Pro status:', error);
    }
}

/**
 * Upgrade user to Pro
 */
function upgradeToProUser() {
    saveProStatus(true);
    closeUpgradeModal();
    // Re-render to update UI
    renderSubscriptions();
}

/**
 * Check if user can add more subscriptions
 * @returns {boolean}
 */
function canAddSubscription() {
    if (appState.isProUser) {
        return true;
    }
    return appState.subscriptions.length < APP_CONFIG.freeLimit;
}

/**
 * Get remaining subscription slots for free users
 * @returns {number}
 */
function getRemainingSlots() {
    if (appState.isProUser) {
        return Infinity;
    }
    return Math.max(0, APP_CONFIG.freeLimit - appState.subscriptions.length);
}

/**
 * Update the subscription limit UI indicator
 */
function updateSubscriptionLimitUI() {
    const indicator = elements.subscriptionLimitIndicator;
    if (!indicator) return;
    
    if (appState.isProUser) {
        indicator.innerHTML = `<span class="limit-badge limit-badge--pro">Pro</span>`;
    } else {
        const remaining = getRemainingSlots();
        const used = appState.subscriptions.length;
        indicator.innerHTML = `
            <span class="limit-badge limit-badge--free">
                ${used}/${APP_CONFIG.freeLimit} used
            </span>
        `;
    }
}

/**
 * Open the upgrade modal
 */
function openUpgradeModal() {
    if (elements.upgradeModal) {
        elements.upgradeModal.classList.add('open');
        document.body.style.overflow = 'hidden';
    }
}

/**
 * Close the upgrade modal
 */
function closeUpgradeModal() {
    if (elements.upgradeModal) {
        elements.upgradeModal.classList.remove('open');
        document.body.style.overflow = '';
    }
}

// ===================================
// Subscription Data Model
// ===================================

/**
 * Subscription object structure:
 * @typedef {Object} Subscription
 * @property {string} id - Unique identifier (UUID)
 * @property {string} name - Name of the subscription service
 * @property {number} price - Cost of the subscription
 * @property {'monthly'|'yearly'} billingCycle - Billing frequency
 * @property {string} nextPaymentDate - ISO date string of next payment
 * @property {string} category - Category of the subscription
 */

/**
 * Available subscription categories
 */
const SUBSCRIPTION_CATEGORIES = [
    'streaming',
    'music',
    'gaming',
    'software',
    'cloud',
    'news',
    'fitness',
    'education',
    'utilities',
    'other'
];

/**
 * Create a new subscription object
 * @param {Object} data - Subscription data
 * @param {string} data.name - Name of the subscription
 * @param {number} data.price - Price of the subscription
 * @param {'monthly'|'yearly'} [data.billingCycle='monthly'] - Billing cycle
 * @param {string} [data.nextPaymentDate] - Next payment date (ISO string)
 * @param {string} [data.category='other'] - Category
 * @returns {Subscription} The new subscription object
 */
function createSubscription({ name, price, billingCycle = 'monthly', nextPaymentDate, category = 'other' }) {
    return {
        id: generateUUID(),
        name: name.trim(),
        price: parseFloat(price) || 0,
        billingCycle: billingCycle === 'yearly' ? 'yearly' : 'monthly',
        nextPaymentDate: nextPaymentDate || new Date().toISOString().split('T')[0],
        category: SUBSCRIPTION_CATEGORIES.includes(category) ? category : 'other'
    };
}

/**
 * Calculate monthly equivalent price
 * @param {Subscription} subscription
 * @returns {number} Monthly price
 */
function getMonthlyPrice(subscription) {
    if (subscription.billingCycle === 'yearly') {
        return subscription.price / 12;
    }
    return subscription.price;
}

/**
 * Calculate yearly equivalent price
 * @param {Subscription} subscription
 * @returns {number} Yearly price
 */
function getYearlyPrice(subscription) {
    if (subscription.billingCycle === 'monthly') {
        return subscription.price * 12;
    }
    return subscription.price;
}

// ===================================
// Local Storage & Persistence
// ===================================

/**
 * Save subscriptions to localStorage
 * @returns {boolean} Success status
 */
function saveSubscriptions() {
    try {
        const data = {
            version: APP_CONFIG.version,
            lastUpdated: new Date().toISOString(),
            subscriptions: appState.subscriptions
        };
        localStorage.setItem(APP_CONFIG.storageKey, JSON.stringify(data));
        console.log(`[Storage] Saved ${appState.subscriptions.length} subscriptions`);
        return true;
    } catch (error) {
        console.error('[Storage] Failed to save subscriptions:', error);
        return false;
    }
}

/**
 * Validate and sanitize a single subscription object from storage
 * @param {*} sub - Raw subscription data
 * @returns {Object|null} Sanitized subscription or null if invalid
 */
function sanitizeSubscription(sub) {
    // Must be an object
    if (!sub || typeof sub !== 'object' || Array.isArray(sub)) {
        return null;
    }
    
    // Sanitize each field with safe defaults
    const sanitized = {
        id: (typeof sub.id === 'string' && sub.id.length > 0) ? sub.id : generateUUID(),
        name: isNonEmptyString(sub.name) ? String(sub.name).trim().substring(0, 100) : 'Unknown Subscription',
        price: isValidPositiveNumber(sub.price) ? Math.min(parseFloat(sub.price), 999999.99) : 0,
        billingCycle: sub.billingCycle === 'yearly' ? 'yearly' : 'monthly',
        nextPaymentDate: isValidDateString(sub.nextPaymentDate) ? sub.nextPaymentDate : getTodayDateString(),
        category: SUBSCRIPTION_CATEGORIES.includes(sub.category) ? sub.category : 'other'
    };
    
    return sanitized;
}

/**
 * Load subscriptions from localStorage with robust error handling
 * @returns {boolean} Success status
 */
function loadSubscriptions() {
    try {
        const rawData = localStorage.getItem(APP_CONFIG.storageKey);
        
        // No data stored yet
        if (!rawData) {
            console.log('[Storage] No saved data found');
            appState.subscriptions = [];
            renderSubscriptions();
            return true;
        }
        
        // Safely parse JSON
        const parsed = safeJSONParse(rawData, null);
        
        // If parsing failed completely, reset to empty
        if (parsed === null) {
            console.warn('[Storage] Corrupted data detected, resetting');
            appState.subscriptions = [];
            // Clear corrupted data
            try {
                localStorage.removeItem(APP_CONFIG.storageKey);
            } catch (e) {
                // Ignore removal errors
            }
            renderSubscriptions();
            return false;
        }
        
        // Handle legacy format (direct array) or new format (object with subscriptions)
        let subscriptionsArray = [];
        
        if (Array.isArray(parsed)) {
            // Legacy format: direct array
            subscriptionsArray = parsed;
            console.log('[Storage] Detected legacy format, migrating...');
        } else if (parsed && typeof parsed === 'object') {
            // New format: object with subscriptions property
            if (Array.isArray(parsed.subscriptions)) {
                subscriptionsArray = parsed.subscriptions;
            } else if (parsed.subscriptions !== undefined) {
                // subscriptions exists but isn't an array - corrupted
                console.warn('[Storage] Invalid subscriptions format, resetting');
                subscriptionsArray = [];
            }
        }
        
        // Sanitize each subscription, filtering out completely invalid ones
        const validSubscriptions = [];
        let invalidCount = 0;
        
        for (const sub of subscriptionsArray) {
            const sanitized = sanitizeSubscription(sub);
            if (sanitized) {
                validSubscriptions.push(sanitized);
            } else {
                invalidCount++;
            }
        }
        
        if (invalidCount > 0) {
            console.warn(`[Storage] Filtered out ${invalidCount} invalid subscription(s)`);
        }
        
        appState.subscriptions = validSubscriptions;
        console.log(`[Storage] Loaded ${appState.subscriptions.length} subscription(s)`);
        
        // Re-save to ensure clean data format
        if (invalidCount > 0 || Array.isArray(parsed)) {
            saveSubscriptions();
        }
        
        renderSubscriptions();
        return true;
        
    } catch (error) {
        console.error('[Storage] Critical error loading subscriptions:', error);
        appState.subscriptions = [];
        
        // Try to clear potentially corrupted data
        try {
            localStorage.removeItem(APP_CONFIG.storageKey);
        } catch (e) {
            // Ignore
        }
        
        renderSubscriptions();
        return false;
    }
}

// ===================================
// Subscription CRUD Operations
// ===================================

/**
 * Add a new subscription
 * @param {Object} subscriptionData - Data for the new subscription
 * @returns {Subscription|null} The created subscription or null on failure
 */
function addSubscription(subscriptionData) {
    try {
        const subscription = createSubscription(subscriptionData);
        appState.subscriptions.push(subscription);
        saveSubscriptions();
        renderSubscriptions();
        console.log(`[Subscriptions] Added: ${subscription.name}`);
        return subscription;
    } catch (error) {
        console.error('[Subscriptions] Failed to add subscription:', error);
        return null;
    }
}

/**
 * Update an existing subscription
 * @param {string} id - Subscription ID
 * @param {Object} updates - Fields to update
 * @returns {Subscription|null} The updated subscription or null if not found
 */
function updateSubscription(id, updates) {
    const index = appState.subscriptions.findIndex(sub => sub.id === id);
    
    if (index === -1) {
        console.warn(`[Subscriptions] Subscription not found: ${id}`);
        return null;
    }
    
    const subscription = appState.subscriptions[index];
    
    // Apply updates with validation
    if (updates.name !== undefined) {
        subscription.name = String(updates.name).trim();
    }
    if (updates.price !== undefined) {
        subscription.price = parseFloat(updates.price) || 0;
    }
    if (updates.billingCycle !== undefined) {
        subscription.billingCycle = updates.billingCycle === 'yearly' ? 'yearly' : 'monthly';
    }
    if (updates.nextPaymentDate !== undefined) {
        subscription.nextPaymentDate = updates.nextPaymentDate;
    }
    if (updates.category !== undefined) {
        subscription.category = SUBSCRIPTION_CATEGORIES.includes(updates.category) 
            ? updates.category 
            : 'other';
    }
    
    saveSubscriptions();
    renderSubscriptions();
    console.log(`[Subscriptions] Updated: ${subscription.name}`);
    return subscription;
}

/**
 * Delete a subscription
 * @param {string} id - Subscription ID
 * @returns {boolean} Success status
 */
function deleteSubscription(id) {
    const index = appState.subscriptions.findIndex(sub => sub.id === id);
    
    if (index === -1) {
        console.warn(`[Subscriptions] Subscription not found: ${id}`);
        return false;
    }
    
    const removed = appState.subscriptions.splice(index, 1)[0];
    saveSubscriptions();
    renderSubscriptions();
    console.log(`[Subscriptions] Deleted: ${removed.name}`);
    return true;
}

/**
 * Get a subscription by ID
 * @param {string} id - Subscription ID
 * @returns {Subscription|null} The subscription or null if not found
 */
function getSubscriptionById(id) {
    return appState.subscriptions.find(sub => sub.id === id) || null;
}

/**
 * Get all subscriptions
 * @returns {Subscription[]} Array of all subscriptions
 */
function getAllSubscriptions() {
    return [...appState.subscriptions];
}

/**
 * Get subscriptions by category
 * @param {string} category - Category to filter by
 * @returns {Subscription[]} Filtered subscriptions
 */
function getSubscriptionsByCategory(category) {
    return appState.subscriptions.filter(sub => sub.category === category);
}

/**
 * Get total monthly cost across all subscriptions
 * @returns {number} Total monthly cost
 */
function getTotalMonthlyCost() {
    return appState.subscriptions.reduce((total, sub) => total + getMonthlyPrice(sub), 0);
}

/**
 * Get total yearly cost across all subscriptions
 * @returns {number} Total yearly cost
 */
function getTotalYearlyCost() {
    return appState.subscriptions.reduce((total, sub) => total + getYearlyPrice(sub), 0);
}

function renderSubscriptions() {
    if (appState.subscriptions.length === 0) {
        elements.subscriptionsList.innerHTML = `
            <div class="empty-state">
                <div class="empty-state__icon">📱</div>
                <h3 class="empty-state__title">No subscriptions yet</h3>
                <p class="empty-state__text">Start tracking your subscriptions by tapping the + button below</p>
            </div>
        `;
    } else {
        // Render subscription items
        elements.subscriptionsList.innerHTML = appState.subscriptions
            .map(sub => createSubscriptionItem(sub))
            .join('');
    }
    
    updateStats();
    
    // Update subscription limit indicator
    updateSubscriptionLimitUI();
    
    // Re-check payment reminders when subscriptions change
    checkPaymentReminders();
}

/**
 * Get category icon
 * @param {string} category
 * @returns {string} Emoji icon
 */
function getCategoryIcon(category) {
    const icons = {
        streaming: '🎬',
        music: '🎵',
        gaming: '🎮',
        software: '💻',
        cloud: '☁️',
        news: '📰',
        fitness: '💪',
        education: '📚',
        utilities: '🔧',
        other: '📦'
    };
    return icons[category] || icons.other;
}

/**
 * Format date for display
 * @param {string} dateString - ISO date string
 * @returns {string} Formatted date
 */
function formatDate(dateString) {
    const date = new Date(dateString);
    const options = { month: 'short', day: 'numeric', year: 'numeric' };
    return date.toLocaleDateString('en-US', options);
}

/**
 * Check if a date is within the next N days
 * @param {string} dateString - ISO date string
 * @param {number} days - Number of days
 * @returns {boolean}
 */
function isDueSoon(dateString, days = 7) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const targetDate = new Date(dateString);
    const diffTime = targetDate.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays >= 0 && diffDays <= days;
}

/**
 * Check if a date is overdue
 * @param {string} dateString - ISO date string
 * @returns {boolean}
 */
function isOverdue(dateString) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const targetDate = new Date(dateString);
    return targetDate < today;
}

/**
 * Get the number of days until a date
 * @param {string} dateString - ISO date string
 * @returns {number} Days until date (negative if overdue)
 */
function getDaysUntil(dateString) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const targetDate = new Date(dateString);
    targetDate.setHours(0, 0, 0, 0);
    const diffTime = targetDate.getTime() - today.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

// ===================================
// Payment Reminders
// ===================================

const REMINDER_DAYS = 3; // Show reminders for payments within 3 days
const REMINDER_DISMISSED_KEY = 'subtrack_reminders_dismissed';

/**
 * Get subscriptions that need reminders (due within 3 days or overdue)
 * @returns {Array} Array of subscriptions with reminder info
 */
function getUpcomingPayments() {
    const reminders = [];
    
    appState.subscriptions.forEach(sub => {
        const daysUntil = getDaysUntil(sub.nextPaymentDate);
        
        // Include if overdue or due within REMINDER_DAYS
        if (daysUntil <= REMINDER_DAYS) {
            reminders.push({
                ...sub,
                daysUntil,
                isOverdue: daysUntil < 0,
                isToday: daysUntil === 0
            });
        }
    });
    
    // Sort by days until payment (overdue first, then soonest)
    reminders.sort((a, b) => a.daysUntil - b.daysUntil);
    
    return reminders;
}

/**
 * Get the reminder text based on days until payment
 * @param {number} daysUntil
 * @returns {string}
 */
function getReminderText(daysUntil) {
    if (daysUntil < 0) {
        const daysOverdue = Math.abs(daysUntil);
        return daysOverdue === 1 ? '1 day overdue' : `${daysOverdue} days overdue`;
    } else if (daysUntil === 0) {
        return 'Due today!';
    } else if (daysUntil === 1) {
        return 'Due tomorrow';
    } else {
        return `Due in ${daysUntil} days`;
    }
}

/**
 * Check if reminders have been dismissed for today
 * @returns {boolean}
 */
function areRemindersDismissed() {
    try {
        const dismissed = localStorage.getItem(REMINDER_DISMISSED_KEY);
        if (!dismissed) return false;
        
        const dismissedDate = new Date(dismissed);
        const today = new Date();
        
        // Check if dismissed today
        return dismissedDate.toDateString() === today.toDateString();
    } catch (error) {
        return false;
    }
}

/**
 * Dismiss reminders for today
 */
function dismissReminders() {
    try {
        localStorage.setItem(REMINDER_DISMISSED_KEY, new Date().toISOString());
    } catch (error) {
        console.error('[Reminders] Failed to save dismissed state:', error);
    }
    
    hideRemindersBanner();
}

/**
 * Show the reminders banner
 */
function showRemindersBanner() {
    if (elements.remindersBanner) {
        elements.remindersBanner.hidden = false;
    }
}

/**
 * Hide the reminders banner
 */
function hideRemindersBanner() {
    if (elements.remindersBanner) {
        elements.remindersBanner.hidden = true;
    }
}

/**
 * Render a single reminder item
 * @param {Object} reminder
 * @returns {string} HTML string
 */
function createReminderItem(reminder) {
    const icon = getCategoryIcon(reminder.category);
    const reminderText = getReminderText(reminder.daysUntil);
    const billingLabel = reminder.billingCycle === 'yearly' ? '/yr' : '/mo';
    
    let itemClass = 'reminder-item';
    if (reminder.isToday) {
        itemClass += ' reminder-item--today';
    } else if (reminder.isOverdue) {
        itemClass += ' reminder-item--overdue';
    }
    
    return `
        <div class="${itemClass}">
            <span class="reminder-item__icon">${icon}</span>
            <div class="reminder-item__content">
                <div class="reminder-item__name">${reminder.name}</div>
                <div class="reminder-item__details">${reminderText}</div>
            </div>
            <span class="reminder-item__amount">$${reminder.price.toFixed(2)}${billingLabel}</span>
        </div>
    `;
}

/**
 * Check and display payment reminders
 */
function checkPaymentReminders() {
    const upcomingPayments = getUpcomingPayments();
    
    // If no upcoming payments or reminders dismissed, hide banner
    if (upcomingPayments.length === 0 || areRemindersDismissed()) {
        hideRemindersBanner();
        return;
    }
    
    // Render reminder items
    if (elements.remindersList) {
        elements.remindersList.innerHTML = upcomingPayments
            .map(reminder => createReminderItem(reminder))
            .join('');
    }
    
    // Show the banner
    showRemindersBanner();
    
    console.log(`[Reminders] Showing ${upcomingPayments.length} payment reminder(s)`);
}

function createSubscriptionItem(subscription) {
    const monthlyPrice = getMonthlyPrice(subscription);
    const icon = getCategoryIcon(subscription.category);
    const formattedDate = formatDate(subscription.nextPaymentDate);
    const billingLabel = subscription.billingCycle === 'yearly' ? 'year' : 'month';
    const dueSoon = isDueSoon(subscription.nextPaymentDate);
    const overdue = isOverdue(subscription.nextPaymentDate);
    
    let dateClass = 'subscription-item__date';
    if (overdue) {
        dateClass += ' subscription-item__date--overdue';
    } else if (dueSoon) {
        dateClass += ' subscription-item__date--soon';
    }
    
    return `
        <div class="subscription-item" data-id="${subscription.id}">
            <div class="subscription-item__icon">${icon}</div>
            <div class="subscription-item__content">
                <div class="subscription-item__header">
                    <h3 class="subscription-item__name">${subscription.name}</h3>
                    <span class="subscription-item__price">$${subscription.price.toFixed(2)}/${billingLabel}</span>
                </div>
                <div class="subscription-item__details">
                    <span class="subscription-item__cycle">${subscription.billingCycle}</span>
                    <span class="subscription-item__separator">•</span>
                    <span class="${dateClass}">
                        ${overdue ? 'Overdue: ' : dueSoon ? 'Due: ' : ''}${formattedDate}
                    </span>
                </div>
                <div class="subscription-item__monthly">
                    $${monthlyPrice.toFixed(2)}/mo equivalent
                </div>
            </div>
            <div class="subscription-item__actions">
                <button class="subscription-item__btn subscription-item__btn--edit" data-action="edit" data-id="${subscription.id}" aria-label="Edit ${subscription.name}">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                    </svg>
                </button>
                <button class="subscription-item__btn subscription-item__btn--delete" data-action="delete" data-id="${subscription.id}" aria-label="Delete ${subscription.name}">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <polyline points="3 6 5 6 21 6"></polyline>
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                        <line x1="10" y1="11" x2="10" y2="17"></line>
                        <line x1="14" y1="11" x2="14" y2="17"></line>
                    </svg>
                </button>
            </div>
        </div>
    `;
}

function updateStats() {
    const monthlyTotal = getTotalMonthlyCost();
    const yearlyTotal = getTotalYearlyCost();
    const subscriptionCount = appState.subscriptions.length;
    
    // Calculate average monthly cost per subscription
    const avgMonthly = subscriptionCount > 0 ? monthlyTotal / subscriptionCount : 0;
    
    // Count subscriptions due in the next 7 days
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const nextWeek = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
    const dueSoonCount = appState.subscriptions.filter(sub => {
        const paymentDate = new Date(sub.nextPaymentDate);
        return paymentDate >= today && paymentDate <= nextWeek;
    }).length;
    
    // Update cost summary cards
    const monthlyTotalEl = document.getElementById('monthlyTotal');
    const yearlyTotalEl = document.getElementById('yearlyTotal');
    
    if (monthlyTotalEl) {
        monthlyTotalEl.textContent = monthlyTotal.toFixed(2);
        monthlyTotalEl.classList.add('updated');
        setTimeout(() => monthlyTotalEl.classList.remove('updated'), 300);
    }
    
    if (yearlyTotalEl) {
        yearlyTotalEl.textContent = yearlyTotal.toFixed(2);
        yearlyTotalEl.classList.add('updated');
        setTimeout(() => yearlyTotalEl.classList.remove('updated'), 300);
    }
    
    // Update quick stats
    const activeCountEl = document.getElementById('activeCount');
    const dueSoonEl = document.getElementById('dueSoonCount');
    const avgMonthlyEl = document.getElementById('avgMonthly');
    
    if (activeCountEl) {
        activeCountEl.textContent = subscriptionCount;
    }
    
    if (dueSoonEl) {
        dueSoonEl.textContent = dueSoonCount;
    }
    
    if (avgMonthlyEl) {
        avgMonthlyEl.textContent = `$${avgMonthly.toFixed(0)}`;
    }
}

// ===================================
// Modal Management
// ===================================

/**
 * Open the add subscription modal
 */
function openModal() {
    // Get today's date
    const today = getTodayDateString();
    
    // Reset form
    elements.addSubscriptionForm.reset();
    
    // Clear any previous validation errors
    clearAllFormErrors();
    
    // Set default date to today and min date
    elements.subNextPayment.value = today;
    elements.subNextPayment.setAttribute('min', today);
    
    // Show modal
    elements.addModal.classList.add('open');
    document.body.style.overflow = 'hidden';
    
    // Focus first input
    setTimeout(() => {
        elements.subName.focus();
    }, 100);
}

/**
 * Close the add subscription modal
 */
function closeModal() {
    elements.addModal.classList.remove('open');
    document.body.style.overflow = '';
    
    // Reset form and clear errors after animation
    setTimeout(() => {
        elements.addSubscriptionForm.reset();
        clearAllFormErrors();
    }, 250);
}

// ===================================
// Event Handlers
// ===================================

/**
 * Handle add button click - opens the modal or shows upgrade prompt
 */
function handleAddButtonClick() {
    if (canAddSubscription()) {
        openModal();
    } else {
        openUpgradeModal();
    }
}

/**
 * Handle form submission
 * @param {Event} event
 */
function handleFormSubmit(event) {
    event.preventDefault();
    
    // Get form data (keep price as string for validation)
    const formData = {
        name: elements.subName.value.trim(),
        price: elements.subPrice.value,
        billingCycle: elements.subBillingCycle.value,
        nextPaymentDate: elements.subNextPayment.value,
        category: elements.subCategory.value
    };
    
    // Validate form
    const validation = validateSubscriptionForm(formData);
    
    if (!validation.isValid) {
        displayFormErrors(validation.errors);
        
        // Focus the first field with an error
        if (validation.errors.name && elements.subName) {
            elements.subName.focus();
        } else if (validation.errors.price && elements.subPrice) {
            elements.subPrice.focus();
        } else if (validation.errors.nextPaymentDate && elements.subNextPayment) {
            elements.subNextPayment.focus();
        }
        
        return;
    }
    
    // Convert price to number for storage
    formData.price = parseFloat(formData.price);
    
    // Add subscription
    const subscription = addSubscription(formData);
    
    if (subscription) {
        console.log('[Form] Subscription added successfully:', subscription.name);
        clearAllFormErrors();
        closeModal();
    } else {
        console.error('[Form] Failed to add subscription');
    }
}

/**
 * Handle keyboard events for modal
 * @param {KeyboardEvent} event
 */
function handleKeyDown(event) {
    if (event.key === 'Escape' && elements.addModal.classList.contains('open')) {
        closeModal();
    }
}

/**
 * Handle subscription list item actions (edit/delete)
 * @param {Event} event
 */
function handleSubscriptionAction(event) {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    
    const action = button.dataset.action;
    const id = button.dataset.id;
    
    if (action === 'delete') {
        handleDeleteSubscription(id);
    } else if (action === 'edit') {
        handleEditSubscription(id);
    }
}

/**
 * Handle delete subscription
 * @param {string} id - Subscription ID
 */
function handleDeleteSubscription(id) {
    const subscription = getSubscriptionById(id);
    if (!subscription) return;
    
    // Confirm deletion
    const confirmed = confirm(`Are you sure you want to delete "${subscription.name}"?`);
    if (confirmed) {
        deleteSubscription(id);
    }
}

/**
 * Handle edit subscription (placeholder for now)
 * @param {string} id - Subscription ID
 */
function handleEditSubscription(id) {
    const subscription = getSubscriptionById(id);
    if (!subscription) return;
    
    // Placeholder - will be implemented later
    console.log('[Edit] Edit subscription:', subscription.name);
    alert(`Edit functionality for "${subscription.name}" coming soon!`);
}

// ===================================
// Screen Navigation
// ===================================

/**
 * Current active screen
 */
let currentScreen = 'home';

/**
 * Navigate to a screen
 * @param {string} screenName - 'home', 'analytics', or 'settings'
 */
function navigateToScreen(screenName) {
    // Hide all screens
    if (elements.dashboard) elements.dashboard.hidden = true;
    if (elements.analyticsScreen) elements.analyticsScreen.hidden = true;
    if (elements.settingsScreen) elements.settingsScreen.hidden = true;
    
    // Show selected screen and update data
    switch (screenName) {
        case 'home':
            if (elements.dashboard) elements.dashboard.hidden = false;
            break;
        case 'analytics':
            if (elements.analyticsScreen) elements.analyticsScreen.hidden = false;
            updateAnalyticsScreen();
            break;
        case 'settings':
            if (elements.settingsScreen) elements.settingsScreen.hidden = false;
            updateSettingsScreen();
            break;
    }
    
    // Update nav active state
    elements.bottomNavItems.forEach(item => {
        const itemScreen = item.dataset.screen;
        if (itemScreen === screenName) {
            item.classList.add('bottom-nav__item--active');
        } else {
            item.classList.remove('bottom-nav__item--active');
        }
    });
    
    // Hide FAB on non-home screens
    if (elements.addButton) {
        elements.addButton.style.display = screenName === 'home' ? '' : 'none';
    }
    
    currentScreen = screenName;
    console.log(`[Navigation] Switched to ${screenName}`);
}

/**
 * Update analytics screen data
 */
function updateAnalyticsScreen() {
    const monthlyTotal = getTotalMonthlyCost();
    const yearlyTotal = getTotalYearlyCost();
    const dailyAvg = monthlyTotal / 30;
    
    // Update spending overview
    const analyticsMonthly = document.getElementById('analyticsMonthly');
    const analyticsYearly = document.getElementById('analyticsYearly');
    const analyticsDaily = document.getElementById('analyticsDaily');
    
    if (analyticsMonthly) analyticsMonthly.textContent = `$${monthlyTotal.toFixed(2)}`;
    if (analyticsYearly) analyticsYearly.textContent = `$${yearlyTotal.toFixed(2)}`;
    if (analyticsDaily) analyticsDaily.textContent = `$${dailyAvg.toFixed(2)}`;
    
    // Update category breakdown
    updateCategoryBreakdown();
    
    // Update billing cycle chart
    updateBillingCycleChart();
}

/**
 * Update category breakdown in analytics
 */
function updateCategoryBreakdown() {
    const categoriesContainer = document.getElementById('analyticsCategories');
    if (!categoriesContainer) return;
    
    if (appState.subscriptions.length === 0) {
        categoriesContainer.innerHTML = '<div class="analytics__empty">Add subscriptions to see category breakdown</div>';
        return;
    }
    
    // Group by category
    const categoryTotals = {};
    appState.subscriptions.forEach(sub => {
        const monthlyPrice = getMonthlyPrice(sub);
        if (!categoryTotals[sub.category]) {
            categoryTotals[sub.category] = { total: 0, count: 0 };
        }
        categoryTotals[sub.category].total += monthlyPrice;
        categoryTotals[sub.category].count += 1;
    });
    
    // Sort by total (descending)
    const sortedCategories = Object.entries(categoryTotals)
        .sort((a, b) => b[1].total - a[1].total);
    
    const totalMonthly = getTotalMonthlyCost();
    
    // Render categories
    categoriesContainer.innerHTML = sortedCategories.map(([category, data]) => {
        const percentage = totalMonthly > 0 ? (data.total / totalMonthly * 100) : 0;
        const icon = getCategoryIcon(category);
        const displayName = category.charAt(0).toUpperCase() + category.slice(1);
        
        return `
            <div class="analytics__category">
                <div class="analytics__category-header">
                    <span class="analytics__category-icon">${icon}</span>
                    <span class="analytics__category-name">${displayName}</span>
                    <span class="analytics__category-amount">$${data.total.toFixed(2)}/mo</span>
                </div>
                <div class="analytics__category-bar">
                    <div class="analytics__category-fill" style="width: ${percentage}%"></div>
                </div>
                <div class="analytics__category-meta">
                    <span>${data.count} subscription${data.count !== 1 ? 's' : ''}</span>
                    <span>${percentage.toFixed(0)}%</span>
                </div>
            </div>
        `;
    }).join('');
}

/**
 * Update billing cycle chart
 */
function updateBillingCycleChart() {
    const monthlyCount = appState.subscriptions.filter(s => s.billingCycle === 'monthly').length;
    const yearlyCount = appState.subscriptions.filter(s => s.billingCycle === 'yearly').length;
    const total = appState.subscriptions.length;
    
    const monthlyPercent = total > 0 ? (monthlyCount / total * 100) : 0;
    const yearlyPercent = total > 0 ? (yearlyCount / total * 100) : 0;
    
    const monthlyBar = document.getElementById('monthlyBar');
    const yearlyBar = document.getElementById('yearlyBar');
    const monthlyCountEl = document.getElementById('monthlyCount');
    const yearlyCountEl = document.getElementById('yearlyCount');
    
    if (monthlyBar) monthlyBar.style.width = `${monthlyPercent}%`;
    if (yearlyBar) yearlyBar.style.width = `${yearlyPercent}%`;
    if (monthlyCountEl) monthlyCountEl.textContent = monthlyCount;
    if (yearlyCountEl) yearlyCountEl.textContent = yearlyCount;
}

/**
 * Update settings screen data
 */
function updateSettingsScreen() {
    // Update plan display
    if (elements.settingsPlan) {
        elements.settingsPlan.textContent = appState.isProUser ? 'Pro' : 'Free';
        elements.settingsPlan.className = 'settings__item-value' + (appState.isProUser ? ' settings__item-value--pro' : '');
    }
    
    // Update upgrade button visibility
    if (elements.settingsUpgradeBtn) {
        elements.settingsUpgradeBtn.style.display = appState.isProUser ? 'none' : '';
    }
    
    // Update subscription count
    if (elements.settingsSubCount) {
        elements.settingsSubCount.textContent = appState.subscriptions.length;
    }
}

/**
 * Export data as JSON file
 */
function exportData() {
    const data = {
        exportDate: new Date().toISOString(),
        version: APP_CONFIG.version,
        subscriptions: appState.subscriptions
    };
    
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = `subtrack-export-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    console.log('[Export] Data exported successfully');
}

/**
 * Clear all data
 */
function clearAllData() {
    const confirmed = confirm('Are you sure you want to delete ALL subscriptions? This cannot be undone.');
    
    if (confirmed) {
        appState.subscriptions = [];
        saveSubscriptions();
        renderSubscriptions();
        updateSettingsScreen();
        console.log('[Data] All subscriptions cleared');
    }
}

function handleNavItemClick(event) {
    const clickedItem = event.currentTarget;
    const screenName = clickedItem.dataset.screen;
    
    if (screenName) {
        navigateToScreen(screenName);
    }
}

function initEventListeners() {
    // Add button - opens modal
    elements.addButton.addEventListener('click', handleAddButtonClick);
    
    // Modal close buttons
    elements.modalClose.addEventListener('click', closeModal);
    elements.modalBackdrop.addEventListener('click', closeModal);
    elements.cancelBtn.addEventListener('click', closeModal);
    
    // Form submission
    elements.addSubscriptionForm.addEventListener('submit', handleFormSubmit);
    
    // Setup form validation listeners (real-time error clearing)
    setupFormValidationListeners();
    
    // Keyboard events
    document.addEventListener('keydown', handleKeyDown);
    
    // Subscription list actions (event delegation)
    elements.subscriptionsList.addEventListener('click', handleSubscriptionAction);
    
    // Reminders dismiss button
    if (elements.dismissReminders) {
        elements.dismissReminders.addEventListener('click', dismissReminders);
    }
    
    // Upgrade modal
    if (elements.upgradeModalClose) {
        elements.upgradeModalClose.addEventListener('click', closeUpgradeModal);
    }
    if (elements.upgradeModalBackdrop) {
        elements.upgradeModalBackdrop.addEventListener('click', closeUpgradeModal);
    }
    if (elements.upgradeBtn) {
        elements.upgradeBtn.addEventListener('click', upgradeToProUser);
    }
    if (elements.upgradeLaterBtn) {
        elements.upgradeLaterBtn.addEventListener('click', closeUpgradeModal);
    }
    
    // Bottom navigation
    elements.bottomNavItems.forEach(item => {
        item.addEventListener('click', handleNavItemClick);
    });
    
    // Settings actions
    if (elements.settingsUpgradeBtn) {
        elements.settingsUpgradeBtn.addEventListener('click', () => {
            openUpgradeModal();
        });
    }
    if (elements.exportDataBtn) {
        elements.exportDataBtn.addEventListener('click', exportData);
    }
    if (elements.clearDataBtn) {
        elements.clearDataBtn.addEventListener('click', clearAllData);
    }
}

// ===================================
// App Initialization
// ===================================

function init() {
    console.log(`${APP_CONFIG.name} v${APP_CONFIG.version} initializing...`);
    
    // Register service worker
    registerServiceWorker();
    
    // Initialize online status listeners
    initOnlineStatusListeners();
    
    // Load Pro status
    loadProStatus();
    
    // Load saved subscriptions
    loadSubscriptions();
    
    // Initialize event listeners
    initEventListeners();
    
    // Check for payment reminders
    checkPaymentReminders();
    
    console.log(`${APP_CONFIG.name} initialized successfully!`);
}

// Start the app when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
