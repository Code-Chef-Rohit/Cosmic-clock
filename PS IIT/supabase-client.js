// Supabase Client
const { createClient } = supabase;

const supabaseClient = createClient(
    CONFIG.SUPABASE_URL,
    CONFIG.SUPABASE_KEY
);

// Database Helper Functions
const db = {
    // User Authentication
    async signUp(email, password, name) {
        const { data, error } = await supabaseClient.auth.signUp({
            email,
            password,
            options: {
                data: {
                    full_name: name
                }
            }
        });
        
        if (error) throw error;
        
        // Create user profile
        if (data.user) {
            await this.createUserProfile(data.user.id, email, name);
        }
        
        return data;
    },

    async signIn(email, password) {
        const { data, error } = await supabaseClient.auth.signInWithPassword({
            email,
            password
        });
        
        if (error) throw error;
        return data;
    },

    async signOut() {
        const { error } = await supabaseClient.auth.signOut();
        if (error) throw error;
    },

    async getCurrentUser() {
        const { data: { user } } = await supabaseClient.auth.getUser();
        return user;
    },

    // User Profile
    async createUserProfile(userId, email, name) {
        const { data, error } = await supabaseClient
            .from('users')
            .insert([
                {
                    id: userId,
                    email: email,
                    name: name,
                    created_at: new Date().toISOString()
                }
            ])
            .select();
        
        if (error) throw error;
        return data;
    },

    async getUserProfile(userId) {
        const { data, error } = await supabaseClient
            .from('users')
            .select('*')
            .eq('id', userId)
            .single();
        
        if (error && error.code !== 'PGRST116') throw error; // Ignore not found
        return data;
    },

    // Watchlist Management
    async addToWatchlist(userId, asteroidData) {
        const { data, error } = await supabaseClient
            .from('watchlist')
            .insert([
                {
                    user_id: userId,
                    asteroid_id: asteroidData.id,
                    asteroid_name: asteroidData.name,
                    is_hazardous: asteroidData.is_potentially_hazardous_asteroid,
                    risk_score: asteroidData.riskScore,
                    diameter_km: asteroidData.estimated_diameter.kilometers.estimated_diameter_max,
                    close_approach_date: asteroidData.close_approach_data[0]?.close_approach_date,
                    miss_distance_km: asteroidData.close_approach_data[0]?.miss_distance?.kilometers,
                    data: asteroidData,
                    created_at: new Date().toISOString()
                }
            ])
            .select();
        
        if (error) {
            // Check if already exists
            if (error.code === '23505') {
                return { exists: true };
            }
            throw error;
        }
        return data;
    },

    async removeFromWatchlist(userId, asteroidId) {
        const { error } = await supabaseClient
            .from('watchlist')
            .delete()
            .eq('user_id', userId)
            .eq('asteroid_id', asteroidId);
        
        if (error) throw error;
    },

    async getWatchlist(userId) {
        const { data, error } = await supabaseClient
            .from('watchlist')
            .select('*')
            .eq('user_id', userId)
            .order('created_at', { ascending: false });
        
        if (error) throw error;
        return data || [];
    },

    async isInWatchlist(userId, asteroidId) {
        const { data, error } = await supabaseClient
            .from('watchlist')
            .select('id')
            .eq('user_id', userId)
            .eq('asteroid_id', asteroidId)
            .single();
        
        return !!data;
    },

    // Alerts Management
    async createAlert(userId, asteroidData, message) {
        const { data, error } = await supabaseClient
            .from('alerts')
            .insert([
                {
                    user_id: userId,
                    asteroid_id: asteroidData.id,
                    asteroid_name: asteroidData.name,
                    message: message,
                    severity: asteroidData.riskLevel,
                    approach_date: asteroidData.close_approach_data[0]?.close_approach_date,
                    miss_distance_km: asteroidData.close_approach_data[0]?.miss_distance?.kilometers,
                    is_read: false,
                    created_at: new Date().toISOString()
                }
            ])
            .select();
        
        if (error) throw error;
        return data;
    },

    async getAlerts(userId, unreadOnly = false) {
        let query = supabaseClient
            .from('alerts')
            .select('*')
            .eq('user_id', userId);
        
        if (unreadOnly) {
            query = query.eq('is_read', false);
        }
        
        const { data, error } = await query.order('created_at', { ascending: false });
        
        if (error) throw error;
        return data || [];
    },

    async markAlertRead(alertId) {
        const { error } = await supabaseClient
            .from('alerts')
            .update({ is_read: true })
            .eq('id', alertId);
        
        if (error) throw error;
    },

    async deleteAlert(alertId) {
        const { error } = await supabaseClient
            .from('alerts')
            .delete()
            .eq('id', alertId);

        if (error) throw error;
    },

    async getUnreadAlertCount(userId) {
        const { count, error } = await supabaseClient
            .from('alerts')
            .select('*', { count: 'exact', head: true })
            .eq('user_id', userId)
            .eq('is_read', false);
        
        if (error) throw error;
        return count || 0;
    }
};

// Auth State Observer
supabaseClient.auth.onAuthStateChange((event, session) => {
    console.log('Auth state changed:', event);
    
    if (event === 'SIGNED_IN') {
        updateUIForAuthState(true, session.user);
    } else if (event === 'SIGNED_OUT') {
        updateUIForAuthState(false, null);
    }
});

// Update UI based on auth state
function updateUIForAuthState(isAuthenticated, user) {
    const loginBtn = document.getElementById('loginBtn');
    const signupBtn = document.getElementById('signupBtn');
    const logoutBtn = document.getElementById('logoutBtn');
    
    if (isAuthenticated && user) {
        loginBtn.style.display = 'none';
        signupBtn.style.display = 'none';
        logoutBtn.style.display = 'block';
        
        // Update profile info
        const profileInfo = document.getElementById('profileInfo');
        if (profileInfo) {
            profileInfo.innerHTML = `
                <h2>${user.user_metadata?.full_name || user.email}</h2>
                <p>${user.email}</p>
            `;
        }
        
        // Load user data
        loadUserData(user.id);
    } else {
        loginBtn.style.display = 'block';
        signupBtn.style.display = 'block';
        logoutBtn.style.display = 'none';
        
        // Reset profile
        const profileInfo = document.getElementById('profileInfo');
        if (profileInfo) {
            profileInfo.innerHTML = `
                <h2>Guest User</h2>
                <p>Please login to access all features</p>
            `;
        }
    }
}

// Load user-specific data
async function loadUserData(userId) {
    try {
        // Load watchlist count
        const watchlist = await db.getWatchlist(userId);
        document.getElementById('userWatchlistCount').textContent = watchlist.length;
        
        // Load alerts count
        const alertCount = await db.getUnreadAlertCount(userId);
        document.getElementById('userAlertsCount').textContent = alertCount;
        document.getElementById('alertBadge').textContent = alertCount;
        
    } catch (error) {
        console.error('Error loading user data:', error);
    }
}

// Check initial auth state
(async () => {
    const user = await db.getCurrentUser();
    updateUIForAuthState(!!user, user);
})();
