// Main Application
const app = {
    currentAsteroids: [],
    currentFilters: {
        riskLevel: 'all',
        hazardousOnly: false
    },

    /**
     * Initialize application
     */
    async init() {
        console.log('🌌 Initializing Cosmic Watch...');
        
        // Set up event listeners
        this.setupEventListeners();
        
        // Set default dates
        this.setDefaultDates();
        
        // Load today's data
        await this.loadTodaysData();
        
        console.log('✅ Cosmic Watch initialized');
    },

    /**
     * Set up all event listeners
     */
    setupEventListeners() {
        // Navigation
        document.querySelectorAll('.nav-link').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const page = link.dataset.page;
                this.navigateTo(page);
            });
        });

        // Fetch button
        document.getElementById('fetchBtn').addEventListener('click', () => {
            this.fetchData();
        });

        // Filters
        document.getElementById('riskFilter').addEventListener('change', (e) => {
            this.currentFilters.riskLevel = e.target.value;
            this.applyFilters();
        });

        document.getElementById('hazardousFilter').addEventListener('change', (e) => {
            this.currentFilters.hazardousOnly = e.target.checked;
            this.applyFilters();
        });

        // Auth buttons
        document.getElementById('loginBtn').addEventListener('click', () => {
            this.showAuthModal('login');
        });

        document.getElementById('signupBtn').addEventListener('click', () => {
            this.showAuthModal('signup');
        });

        document.getElementById('logoutBtn').addEventListener('click', () => {
            this.logout();
        });

        // Auth modal
        document.querySelector('.modal-close').addEventListener('click', () => {
            this.closeAuthModal();
        });

        document.getElementById('authToggleLink').addEventListener('click', (e) => {
            e.preventDefault();
            this.toggleAuthMode();
        });

        document.getElementById('authForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleAuthSubmit();
        });

        // Detail modal close
        document.querySelectorAll('.modal-close')[1].addEventListener('click', () => {
            document.getElementById('detailModal').classList.remove('active');
        });

        // Close modals on background click
        document.querySelectorAll('.modal').forEach(modal => {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) {
                    modal.classList.remove('active');
                }
            });
        });
    },

    /**
     * Set default date range
     */
    setDefaultDates() {
        const today = new Date();
        const endDate = new Date();
        endDate.setDate(today.getDate() + 7);

        document.getElementById('startDate').valueAsDate = today;
        document.getElementById('endDate').valueAsDate = endDate;
    },

    /**
     * Load today's asteroid data
     */
    async loadTodaysData() {
        ui.setLoading(true);
        
        try {
            const data = await nasaAPI.getToday();
            
            // Enrich with risk scores
            this.currentAsteroids = riskCalculator.enrichAsteroids(data.asteroids);
            
            // Sort by risk score (highest first)
            this.currentAsteroids = nasaAPI.sortAsteroids(this.currentAsteroids, 'risk');
            
            // Update UI
            const stats = nasaAPI.getStatistics(this.currentAsteroids);
            ui.updateStatistics(stats);
            ui.renderAsteroids(this.currentAsteroids);
            
            ui.showToast(`Loaded ${data.elementCount} asteroids`);
            // After loading current data, check any alert triggers for the user
            try { await this.checkAlertTriggers(); } catch (e) { console.error('Alert trigger check failed:', e); }
        } catch (error) {
            console.error('Error loading today\'s data:', error);
            ui.showToast('Error loading asteroid data', 'error');
        } finally {
            ui.setLoading(false);
        }
    },

    /**
     * Check alert triggers for signed-in user against latest asteroid data.
     * Parses a target token in the alert message `TARGET_KM:<number>` and
     * fires the alert (shows toast + marks read) when current miss distance <= target.
     */
    async checkAlertTriggers() {
        const user = await db.getCurrentUser();
        if (!user) return;

        const alerts = await db.getAlerts(user.id, false);
        if (!alerts || alerts.length === 0) return;

        for (const alert of alerts) {
            // Try to parse TARGET_KM from message
            const m = (alert.message || '').match(/TARGET_KM:(\d+(?:\.\d+)?)/);
            if (!m) continue;
            const targetKm = parseFloat(m[1]);
            if (isNaN(targetKm)) continue;

            // Get current asteroid data (prefer cached)
            let asteroid = this.currentAsteroids.find(a => a.id === alert.asteroid_id);
            if (!asteroid) {
                try {
                    asteroid = await nasaAPI.lookupAsteroid(alert.asteroid_id);
                    asteroid = riskCalculator.enrichAsteroid(asteroid);
                } catch (err) {
                    console.error('Failed to lookup asteroid for alert trigger:', err);
                    continue;
                }
            }

            const approach = asteroid.close_approach_data && asteroid.close_approach_data[0];
            if (!approach || !approach.miss_distance || !approach.miss_distance.kilometers) continue;

            const missKm = parseFloat(approach.miss_distance.kilometers);
            if (missKm <= targetKm) {
                // Trigger: notify user and mark alert as read to avoid repeated firing
                ui.showToast(`Alert triggered: ${alert.asteroid_name} reached target (${riskCalculator.formatDistance(missKm)})`, 'success');
                try { await db.markAlertRead(alert.id); } catch (e) { console.error('Failed to mark alert read:', e); }

                // Update badge
                try {
                    const count = await db.getUnreadAlertCount(user.id);
                    const badge = document.getElementById('alertBadge'); if (badge) badge.textContent = count;
                } catch (e) { /* ignore */ }
            }
        }
    },

    /**
     * Fetch data for selected date range
     */
    async fetchData() {
        const startDate = document.getElementById('startDate').value;
        const endDate = document.getElementById('endDate').value;

        if (!startDate || !endDate) {
            ui.showToast('Please select both start and end dates', 'error');
            return;
        }

        // Validate date range
        const start = new Date(startDate);
        const end = new Date(endDate);
        const diffDays = (end - start) / (1000 * 60 * 60 * 24);

        if (diffDays > 7) {
            ui.showToast('Date range cannot exceed 7 days', 'error');
            return;
        }

        if (diffDays < 0) {
            ui.showToast('End date must be after start date', 'error');
            return;
        }

        ui.setLoading(true);

        try {
            const data = await nasaAPI.getFeed(startDate, endDate);
            
            // Enrich with risk scores
            this.currentAsteroids = riskCalculator.enrichAsteroids(data.asteroids);
            
            // Sort by risk score
            this.currentAsteroids = nasaAPI.sortAsteroids(this.currentAsteroids, 'risk');
            
            // Apply current filters
            this.applyFilters();
            
            ui.showToast(`Loaded ${data.elementCount} asteroids`);
        } catch (error) {
            console.error('Error fetching data:', error);
            ui.showToast('Error fetching asteroid data. Please check your API key.', 'error');
        } finally {
            ui.setLoading(false);
        }
    },

    /**
     * Apply current filters
     */
    applyFilters() {
        const filtered = nasaAPI.filterAsteroids(this.currentAsteroids, this.currentFilters);
        
        const stats = nasaAPI.getStatistics(filtered);
        ui.updateStatistics(stats);
        ui.renderAsteroids(filtered);
    },

    /**
     * Navigate to page
     */
    navigateTo(page) {
        // Update nav links
        document.querySelectorAll('.nav-link').forEach(link => {
            link.classList.remove('active');
            if (link.dataset.page === page) {
                link.classList.add('active');
            }
        });

        // Update pages
        document.querySelectorAll('.page').forEach(p => {
            p.classList.remove('active');
        });

        const targetPage = document.getElementById(`${page}Page`);
        if (targetPage) {
            targetPage.classList.add('active');
        }

        // Load page-specific data
        if (page === 'watchlist') {
            ui.renderWatchlist();
        } else if (page === 'alerts') {
            ui.renderAlerts();
        }
    },

    /**
     * Show asteroid detail modal
     */
    async showAsteroidDetail(asteroidId) {
        try {
            // Find in current data or fetch
            let asteroid = this.currentAsteroids.find(a => a.id === asteroidId);
            
            if (!asteroid) {
                ui.setLoading(true);
                asteroid = await nasaAPI.lookupAsteroid(asteroidId);
                asteroid = riskCalculator.enrichAsteroid(asteroid);
                ui.setLoading(false);
            }

            const detailHTML = ui.createAsteroidDetail(asteroid);
            document.getElementById('asteroidDetail').innerHTML = detailHTML;
            document.getElementById('detailModal').classList.add('active');
        } catch (error) {
            console.error('Error loading asteroid detail:', error);
            ui.showToast('Error loading asteroid details', 'error');
        }
    },

    /**
     * Toggle watchlist
     */
    async toggleWatchlist(asteroidId) {
        const user = await db.getCurrentUser();
        
        if (!user) {
            ui.showToast('Please create an account to use the watchlist', 'info');
            this.showAuthModal('signup');
            return;
        }

        try {
            const isInWatchlist = await db.isInWatchlist(user.id, asteroidId);
            
            if (isInWatchlist) {
                // Remove from watchlist
                await db.removeFromWatchlist(user.id, asteroidId);
                ui.showToast('Removed from watchlist', 'success');
                
                // Update button
                const btn = document.querySelector(`[data-watchlist-btn="${asteroidId}"]`);
                if (btn) {
                    btn.classList.remove('active');
                    btn.innerHTML = '<i class="fas fa-star"></i> Add to Watchlist';
                }
            } else {
                // Add to watchlist
                const asteroid = this.currentAsteroids.find(a => a.id === asteroidId);
                
                if (!asteroid) {
                    ui.showToast('Asteroid not found', 'error');
                    return;
                }

                const addResult = await db.addToWatchlist(user.id, asteroid);
                if (addResult && addResult.exists) {
                    ui.showToast('Already in your watchlist', 'info');
                } else {
                    ui.showToast('Added to watchlist', 'success');
                }
                
                // Update button
                const btn = document.querySelector(`[data-watchlist-btn="${asteroidId}"]`);
                if (btn) {
                    btn.classList.add('active');
                    btn.innerHTML = '<i class="fas fa-star"></i> In Watchlist';
                }

                // NOTE: alerts are now created explicitly via "Create Alert".
            }

            // Update user stats
            loadUserData(user.id);
        } catch (error) {
            console.error('Error toggling watchlist:', error);
            ui.showToast('Error updating watchlist', 'error');
        }
    },

    /**
     * Create an alert from an asteroid card
     */
    async createAlertFromCard(asteroidId) {
        const user = await db.getCurrentUser();
        if (!user) {
            ui.showToast('Please create an account to create alerts', 'info');
            this.showAuthModal('signup');
            return;
        }

        try {
            let asteroid = this.currentAsteroids.find(a => a.id === asteroidId);
            if (!asteroid) {
                ui.setLoading(true);
                asteroid = await nasaAPI.lookupAsteroid(asteroidId);
                asteroid = riskCalculator.enrichAsteroid(asteroid);
                ui.setLoading(false);
            }

            if (!asteroid || !asteroid.close_approach_data || asteroid.close_approach_data.length === 0) {
                ui.showToast('Cannot create alert: missing approach data', 'error');
                return;
            }

            const approach = asteroid.close_approach_data[0];

            // Ask user for a target miss distance in kilometers (optional)
            let targetKm = prompt('Enter target miss distance in km (leave blank for immediate alert):', '');
            targetKm = targetKm ? parseFloat(targetKm) : null;

            let message = `${asteroid.name} will approach Earth within ${riskCalculator.formatDistance(approach.miss_distance.kilometers)} on ${new Date(approach.close_approach_date).toLocaleDateString()}`;
            if (targetKm && !isNaN(targetKm)) {
                // Append a machine-readable target token so we can trigger later
                message += ` ||TARGET_KM:${targetKm}`;
            }

            const alertResult = await db.createAlert(user.id, asteroid, message);
            if (alertResult) {
                ui.showToast('Alert created successfully', 'success');

                // Update alert count/badge
                const alertCount = await db.getUnreadAlertCount(user.id);
                const badge = document.getElementById('alertBadge');
                if (badge) badge.textContent = alertCount;

                // If currently on alerts page, refresh list
                const alertsPage = document.getElementById('alertsPage');
                if (alertsPage && alertsPage.classList.contains('active')) {
                    ui.renderAlerts();
                }
            }
        } catch (error) {
            console.error('Error creating alert from card:', error);
            ui.showToast(error.message || 'Error creating alert', 'error');
        }
    },

    /**
     * Delete an alert
     */
    async deleteAlert(alertId) {
        try {
            await db.deleteAlert(alertId);
            ui.showToast('Alert deleted', 'success');

            // Refresh alerts and badge
            const user = await db.getCurrentUser();
            if (user) {
                const count = await db.getUnreadAlertCount(user.id);
                const badge = document.getElementById('alertBadge');
                if (badge) badge.textContent = count;
                ui.renderAlerts();
            }
        } catch (error) {
            console.error('Error deleting alert:', error);
            ui.showToast('Error deleting alert', 'error');
        }
    },

    /**
     * Show auth modal
     */
    showAuthModal(mode) {
        const modal = document.getElementById('authModal');
        const title = document.getElementById('authTitle');
        const nameGroup = document.getElementById('nameGroup');
        const submitBtn = document.getElementById('authSubmitBtn');
        const toggleText = document.getElementById('authToggleText');
        const toggleLink = document.getElementById('authToggleLink');

        if (mode === 'login') {
            title.textContent = 'Sign In to Cosmic Watch';
            nameGroup.style.display = 'none';
            submitBtn.textContent = 'Sign In';
            toggleText.textContent = "Don't have an account?";
            toggleLink.textContent = 'Sign Up';
            submitBtn.dataset.mode = 'login';
        } else {
            title.textContent = 'Create Account';
            nameGroup.style.display = 'block';
            submitBtn.textContent = 'Sign Up';
            toggleText.textContent = 'Already have an account?';
            toggleLink.textContent = 'Sign In';
            submitBtn.dataset.mode = 'signup';
        }

        modal.classList.add('active');
    },

    /**
     * Close auth modal
     */
    closeAuthModal() {
        document.getElementById('authModal').classList.remove('active');
        document.getElementById('authForm').reset();
    },

    /**
     * Toggle auth mode
     */
    toggleAuthMode() {
        const submitBtn = document.getElementById('authSubmitBtn');
        const currentMode = submitBtn.dataset.mode;
        this.showAuthModal(currentMode === 'login' ? 'signup' : 'login');
    },

    /**
     * Handle auth form submit
     */
    async handleAuthSubmit() {
        const email = document.getElementById('authEmail').value;
        const password = document.getElementById('authPassword').value;
        const name = document.getElementById('authName').value;
        const mode = document.getElementById('authSubmitBtn').dataset.mode;

        try {
            if (mode === 'signup') {
                await db.signUp(email, password, name);
                ui.showToast('Account created successfully!', 'success');
            } else {
                await db.signIn(email, password);
                ui.showToast('Logged in successfully!', 'success');
            }

            this.closeAuthModal();
        } catch (error) {
            console.error('Auth error:', error);
            ui.showToast(error.message || 'Authentication failed', 'error');
        }
    },

    /**
     * Logout
     */
    async logout() {
        try {
            await db.signOut();
            ui.showToast('Logged out successfully', 'success');
            this.navigateTo('dashboard');
        } catch (error) {
            console.error('Logout error:', error);
            ui.showToast('Error logging out', 'error');
        }
    }
};

// Initialize app when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => app.init());
} else {
    app.init();
}

// Auto-refresh data every 30 minutes
setInterval(() => {
    console.log('Auto-refreshing asteroid data...');
    app.loadTodaysData();
}, 30 * 60 * 1000);
