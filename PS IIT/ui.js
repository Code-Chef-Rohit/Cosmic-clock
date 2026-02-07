// UI Helper Functions
const ui = {
    /**
     * Show toast notification
     */
    showToast(message, type = 'success') {
        const toast = document.getElementById('toast');
        toast.textContent = message;
        toast.className = `toast ${type}`;
        toast.classList.add('show');
        
        setTimeout(() => {
            toast.classList.remove('show');
        }, 3000);
    },

    /**
     * Show/hide loading spinner
     */
    setLoading(isLoading) {
        const loading = document.getElementById('loading');
        const asteroidsGrid = document.getElementById('asteroidsGrid');
        const noData = document.getElementById('noData');
        
        if (isLoading) {
            loading.style.display = 'flex';
            asteroidsGrid.style.display = 'none';
            noData.style.display = 'none';
        } else {
            loading.style.display = 'none';
        }
    },

    /**
     * Update statistics cards
     */
    updateStatistics(stats) {
        document.getElementById('totalAsteroids').textContent = stats.total.toLocaleString();
        document.getElementById('hazardousCount').textContent = stats.hazardous.toLocaleString();
        
        if (stats.closestDistance !== Infinity) {
            document.getElementById('closestDistance').textContent = 
                riskCalculator.formatDistance(stats.closestDistance);
        } else {
            document.getElementById('closestDistance').textContent = '-';
        }
        
        if (stats.fastestSpeed > 0) {
            document.getElementById('fastestSpeed').textContent = 
                stats.fastestSpeed.toLocaleString(undefined, { maximumFractionDigits: 0 });
        } else {
            document.getElementById('fastestSpeed').textContent = '-';
        }
    },

    /**
     * Create asteroid card HTML
     */
    createAsteroidCard(asteroid, isInWatchlist = false) {
        const approach = asteroid.close_approach_data[0];
        const diameter = asteroid.estimated_diameter?.kilometers?.estimated_diameter_max || 0;
        const velocity = riskCalculator.formatVelocity(approach.relative_velocity.kilometers_per_hour);
        const distance = riskCalculator.formatDistance(approach.miss_distance.kilometers);
        
        return `
            <div class="asteroid-card" data-asteroid-id="${asteroid.id}">
                <div class="asteroid-header">
                    <h3 class="asteroid-name">${asteroid.name}</h3>
                    <div class="asteroid-badges">
                        ${asteroid.is_potentially_hazardous_asteroid 
                            ? '<span class="badge badge-hazardous"><i class="fas fa-exclamation-triangle"></i> Hazardous</span>' 
                            : ''}
                    </div>
                </div>
                
                <div class="risk-score">
                    <div class="risk-gauge ${asteroid.riskLevel}">
                        ${asteroid.riskScore}
                    </div>
                    <div class="risk-details">
                        <div class="risk-level" style="color: ${asteroid.riskColor}">
                            ${asteroid.riskLabel} Risk
                        </div>
                        <div style="font-size: 0.75rem; color: var(--text-secondary);">
                            Risk Score
                        </div>
                    </div>
                </div>
                
                <div class="asteroid-info">
                    <div class="info-row">
                        <span class="info-label">
                            <i class="fas fa-calendar"></i> Close Approach
                        </span>
                        <span class="info-value">${new Date(approach.close_approach_date).toLocaleDateString()}</span>
                    </div>
                    <div class="info-row">
                        <span class="info-label">
                            <i class="fas fa-arrows-alt-h"></i> Miss Distance
                        </span>
                        <span class="info-value">${distance}</span>
                    </div>
                    <div class="info-row">
                        <span class="info-label">
                            <i class="fas fa-tachometer-alt"></i> Velocity
                        </span>
                        <span class="info-value">${velocity.display}</span>
                    </div>
                    <div class="info-row">
                        <span class="info-label">
                            <i class="fas fa-ruler"></i> Diameter
                        </span>
                        <span class="info-value">${riskCalculator.formatDiameter(asteroid)}</span>
                    </div>
                </div>
                
                <div class="asteroid-actions">
                    <button class="btn btn-primary btn-sm" onclick="app.showAsteroidDetail('${asteroid.id}')">
                        <i class="fas fa-info-circle"></i> Details
                    </button>
                    <button class="btn btn-sm btn-outline" onclick="app.createAlertFromCard('${asteroid.id}')">
                        <i class="fas fa-bell"></i> Create Alert
                    </button>
                    <button class="btn btn-watchlist btn-sm ${isInWatchlist ? 'active' : ''}" 
                            onclick="app.toggleWatchlist('${asteroid.id}')" 
                            data-watchlist-btn="${asteroid.id}">
                        <i class="fas fa-star"></i> ${isInWatchlist ? 'In Watchlist' : 'Add to Watchlist'}
                    </button>
                </div>
            </div>
        `;
    },

    /**
     * Render asteroids grid
     */
    renderAsteroids(asteroids) {
        const grid = document.getElementById('asteroidsGrid');
        const noData = document.getElementById('noData');
        
        if (asteroids.length === 0) {
            grid.style.display = 'none';
            noData.style.display = 'block';
            return;
        }
        
        grid.style.display = 'grid';
        noData.style.display = 'none';
        
        // Get current user's watchlist
        db.getCurrentUser().then(async user => {
            let watchlistIds = [];
            
            if (user) {
                const watchlist = await db.getWatchlist(user.id);
                watchlistIds = watchlist.map(item => item.asteroid_id);
            }
            
            grid.innerHTML = asteroids
                .map(asteroid => this.createAsteroidCard(asteroid, watchlistIds.includes(asteroid.id)))
                .join('');
        });
    },

    /**
     * Create asteroid detail modal content
     */
    createAsteroidDetail(asteroid) {
        const approach = asteroid.close_approach_data[0];
        const threat = riskCalculator.getThreatAssessment(asteroid);
        const probability = riskCalculator.calculateImpactProbability(asteroid);
        const energy = riskCalculator.calculateKineticEnergy(asteroid);
        const sizeComparison = riskCalculator.getSizeComparison(
            asteroid.estimated_diameter?.kilometers?.estimated_diameter_max || 0
        );
        
        return `
            <div class="asteroid-detail-header">
                <h2>${asteroid.name}</h2>
                <span class="badge badge-hazardous" style="font-size: 1rem;">
                    ${threat.emoji} ${threat.threat}
                </span>
            </div>
            
            <div class="risk-score" style="margin: var(--spacing-lg) 0;">
                <div class="risk-gauge ${asteroid.riskLevel}" style="width: 5rem; height: 5rem; font-size: 2rem;">
                    ${asteroid.riskScore}
                </div>
                <div class="risk-details">
                    <div class="risk-level" style="color: ${asteroid.riskColor}; font-size: 1.5rem;">
                        ${asteroid.riskLabel} Risk
                    </div>
                    <p style="color: var(--text-secondary); margin-top: var(--spacing-sm);">
                        ${threat.action}
                    </p>
                </div>
            </div>
            
            <div style="display: grid; gap: var(--spacing-lg); margin-top: var(--spacing-xl);">
                <div class="detail-section">
                    <h3><i class="fas fa-rocket"></i> Close Approach Data</h3>
                    <div class="asteroid-info">
                        <div class="info-row">
                            <span class="info-label">Date</span>
                            <span class="info-value">${new Date(approach.close_approach_date_full).toLocaleString()}</span>
                        </div>
                        <div class="info-row">
                            <span class="info-label">Miss Distance</span>
                            <span class="info-value">${riskCalculator.formatDistance(approach.miss_distance.kilometers)}</span>
                        </div>
                        <div class="info-row">
                            <span class="info-label">Miss Distance (Lunar)</span>
                            <span class="info-value">${parseFloat(approach.miss_distance.lunar).toFixed(2)} LD</span>
                        </div>
                        <div class="info-row">
                            <span class="info-label">Relative Velocity</span>
                            <span class="info-value">${riskCalculator.formatVelocity(approach.relative_velocity.kilometers_per_hour).display}</span>
                        </div>
                        <div class="info-row">
                            <span class="info-label">Orbiting Body</span>
                            <span class="info-value">${approach.orbiting_body}</span>
                        </div>
                    </div>
                </div>
                
                <div class="detail-section">
                    <h3><i class="fas fa-ruler-combined"></i> Physical Characteristics</h3>
                    <div class="asteroid-info">
                        <div class="info-row">
                            <span class="info-label">Estimated Diameter</span>
                            <span class="info-value">${riskCalculator.formatDiameter(asteroid)}</span>
                        </div>
                        <div class="info-row">
                            <span class="info-label">Size Comparison</span>
                            <span class="info-value">${sizeComparison}</span>
                        </div>
                        <div class="info-row">
                            <span class="info-label">Absolute Magnitude</span>
                            <span class="info-value">${asteroid.absolute_magnitude_h.toFixed(2)}</span>
                        </div>
                        ${energy ? `
                        <div class="info-row">
                            <span class="info-label">Kinetic Energy</span>
                            <span class="info-value">${energy.display}</span>
                        </div>
                        ` : ''}
                    </div>
                </div>
                
                <div class="detail-section">
                    <h3><i class="fas fa-percentage"></i> Impact Probability</h3>
                    <div class="asteroid-info">
                        <div class="info-row">
                            <span class="info-label">Probability</span>
                            <span class="info-value">${probability.display}</span>
                        </div>
                        <div class="info-row">
                            <span class="info-label">Percentage</span>
                            <span class="info-value">${probability.percentage}%</span>
                        </div>
                    </div>
                    <p style="color: var(--text-secondary); font-size: 0.875rem; margin-top: var(--spacing-sm);">
                        <i class="fas fa-info-circle"></i> This is a simplified educational calculation. 
                        Actual impact probability calculations are much more complex.
                    </p>
                </div>
                
                ${asteroid.orbital_data ? `
                <div class="detail-section">
                    <h3><i class="fas fa-satellite"></i> Orbital Data</h3>
                    <div class="asteroid-info">
                        <div class="info-row">
                            <span class="info-label">Orbit ID</span>
                            <span class="info-value">${asteroid.orbital_data.orbit_id}</span>
                        </div>
                        <div class="info-row">
                            <span class="info-label">First Observed</span>
                            <span class="info-value">${asteroid.orbital_data.first_observation_date}</span>
                        </div>
                        <div class="info-row">
                            <span class="info-label">Last Observed</span>
                            <span class="info-value">${asteroid.orbital_data.last_observation_date}</span>
                        </div>
                        <div class="info-row">
                            <span class="info-label">Observations Used</span>
                            <span class="info-value">${asteroid.orbital_data.observations_used}</span>
                        </div>
                        <div class="info-row">
                            <span class="info-label">Orbit Uncertainty</span>
                            <span class="info-value">${asteroid.orbital_data.orbit_uncertainty}</span>
                        </div>
                        <div class="info-row">
                            <span class="info-label">Orbital Period</span>
                            <span class="info-value">${parseFloat(asteroid.orbital_data.orbital_period).toFixed(2)} days</span>
                        </div>
                    </div>
                </div>
                ` : ''}
                
                <div class="detail-section">
                    <h3><i class="fas fa-link"></i> More Information</h3>
                    <a href="${asteroid.nasa_jpl_url}" target="_blank" class="btn btn-primary" style="display: inline-flex; align-items: center; gap: 0.5rem;">
                        <i class="fas fa-external-link-alt"></i> View on NASA JPL
                    </a>
                </div>
            </div>
        `;
    },

    /**
     * Render watchlist
     */
    async renderWatchlist() {
        const user = await db.getCurrentUser();
        const grid = document.getElementById('watchlistGrid');
        const empty = document.getElementById('watchlistEmpty');
        
        if (!user) {
            grid.style.display = 'none';
            empty.style.display = 'block';
            empty.innerHTML = `
                <i class="fas fa-lock"></i>
                <h3>Login Required</h3>
                <p>Please login to access your watchlist</p>
            `;
            return;
        }
        
        const watchlist = await db.getWatchlist(user.id);
        
        if (watchlist.length === 0) {
            grid.style.display = 'none';
            empty.style.display = 'block';
            return;
        }
        
        grid.style.display = 'grid';
        empty.style.display = 'none';
        
        // Enrich asteroids with current data
        const enrichedAsteroids = watchlist.map(item => {
            const asteroid = item.data;
            return riskCalculator.enrichAsteroid(asteroid);
        });
        
        grid.innerHTML = enrichedAsteroids
            .map(asteroid => this.createAsteroidCard(asteroid, true))
            .join('');
    },

    /**
     * Render alerts
     */
    async renderAlerts() {
        const user = await db.getCurrentUser();
        const list = document.getElementById('alertsList');
        const empty = document.getElementById('alertsEmpty');
        try {
            if (!user) {
                list.style.display = 'none';
                empty.style.display = 'block';
                empty.innerHTML = `
                    <i class="fas fa-lock"></i>
                    <h3>Login Required</h3>
                    <p>Please login to view alerts</p>
                `;
                return;
            }

            const alerts = await db.getAlerts(user.id);

            if (!alerts || alerts.length === 0) {
                list.style.display = 'none';
                empty.style.display = 'block';
                ui.showToast('No alerts found for your account', 'info');
                return;
            }

            list.style.display = 'grid';
            empty.style.display = 'none';

            list.innerHTML = alerts.map(alert => `
            <div class="alert-item ${alert.severity}">
                <div class="alert-icon ${alert.severity}">
                    <i class="fas fa-bell"></i>
                </div>
                <div class="alert-content">
                    <h4 class="alert-title">${alert.asteroid_name} <span class="badge">${(alert.severity||'').toUpperCase()}</span></h4>
                    <p class="alert-message">${alert.message}</p>
                    <div class="alert-details" style="margin-top:0.5rem; font-size:0. ninerem; color:var(--text-secondary);">
                        <span><i class="fas fa-calendar"></i> Approach: ${alert.approach_date ? new Date(alert.approach_date).toLocaleDateString() : '-'}</span>
                        <span style="margin-left:1rem;"><i class="fas fa-arrows-alt-h"></i> Miss: ${alert.miss_distance_km ? riskCalculator.formatDistance(alert.miss_distance_km) : '-'}</span>
                        <span style="margin-left:1rem;"><i class="fas fa-exclamation-circle"></i> Severity: ${alert.severity || '-'}</span>
                    </div>
                    <div class="alert-time" style="margin-top:0.5rem;">
                        <i class="fas fa-clock"></i> ${new Date(alert.created_at).toLocaleString()}
                    </div>
                    <div class="alert-actions" style="margin-top:0.5rem; display:flex; gap:0.5rem;">
                        <button class="btn btn-sm btn-primary" onclick="app.showAsteroidDetail('${alert.asteroid_id}')">
                            <i class="fas fa-info-circle"></i> View Details
                        </button>
                        <button class="btn btn-sm btn-outline" onclick="app.deleteAlert('${alert.id}')">
                            <i class="fas fa-trash"></i> Delete
                        </button>
                    </div>
                </div>
            </div>
        `).join('');
        } catch (err) {
            console.error('Error rendering alerts:', err);
            ui.showToast('Error loading alerts', 'error');
        }
    }
};
