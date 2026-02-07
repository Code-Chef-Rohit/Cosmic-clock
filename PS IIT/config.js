const CONFIG = {
    // NASA API
    NASA_API_KEY: 'xFiMOa9Sh0Ea9yvUXkjdRdE55s4XMmNuxUaIa7kc',
    NASA_BASE_URL: 'https://api.nasa.gov/neo/rest/v1',
    
    SUPABASE_URL: 'https://yzhkczfhbqgeokpvmtld.supabase.co',
    SUPABASE_KEY: 'sb_publishable_3X9F4-chLIPvIKm2pWk9OA_y-eEE7w-',
    
    // App Settings
    DEFAULT_DATE_RANGE: 7, // days
    MAX_DATE_RANGE: 7, // NASA API limit
    ALERT_THRESHOLD_KM: 10000000, // 10 million km
    
    // Risk Scoring Weights
    RISK_WEIGHTS: {
        HAZARD: 0.4,
        SIZE: 0.3,
        PROXIMITY: 0.3
    }
};

// Risk Level Thresholds
const RISK_LEVELS = {
    CRITICAL: { min: 80, max: 100, color: '#ef4444', label: 'Critical' },
    HIGH: { min: 60, max: 79, color: '#f97316', label: 'High' },
    MEDIUM: { min: 40, max: 59, color: '#eab308', label: 'Medium' },
    LOW: { min: 0, max: 39, color: '#22c55e', label: 'Low' }
};

// Export for use in other files
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { CONFIG, RISK_LEVELS };
}
