// Risk Analysis Engine
const riskCalculator = {
    /**
     * Calculate risk score for an asteroid (0-100)
     * Based on: Hazard status (40%), Size (30%), Proximity (30%)
     */
    calculateRiskScore(asteroid) {
        let score = 0;
        
        // Factor 1: NASA Hazard Classification (40%)
        const hazardFactor = asteroid.is_potentially_hazardous_asteroid ? 1 : 0.3;
        score += hazardFactor * 40;
        
        // Factor 2: Size (30%)
        if (asteroid.estimated_diameter) {
            const diameterKm = asteroid.estimated_diameter.kilometers.estimated_diameter_max;
            // Normalize: 2km diameter = max score
            const sizeFactor = Math.min(diameterKm / 2, 1);
            score += sizeFactor * 30;
        }
        
        // Factor 3: Proximity (30%)
        if (asteroid.close_approach_data && asteroid.close_approach_data.length > 0) {
            const approach = asteroid.close_approach_data[0];
            const missDistanceKm = parseFloat(approach.miss_distance.kilometers);
            
            // Normalize: 10 million km = 0, closer = higher score
            const proximityFactor = Math.max(0, 1 - (missDistanceKm / 10000000));
            score += proximityFactor * 30;
        }
        
        return Math.round(score);
    },

    /**
     * Get risk level from score
     */
    getRiskLevel(score) {
        if (score >= 80) return 'critical';
        if (score >= 60) return 'high';
        if (score >= 40) return 'medium';
        return 'low';
    },

    /**
     * Get risk level details
     */
    getRiskLevelDetails(level) {
        return RISK_LEVELS[level.toUpperCase()] || RISK_LEVELS.LOW;
    },

    /**
     * Enrich asteroid with risk data
     */
    enrichAsteroid(asteroid) {
        const riskScore = this.calculateRiskScore(asteroid);
        const riskLevel = this.getRiskLevel(riskScore);
        const riskDetails = this.getRiskLevelDetails(riskLevel);
        
        return {
            ...asteroid,
            riskScore,
            riskLevel,
            riskColor: riskDetails.color,
            riskLabel: riskDetails.label
        };
    },

    /**
     * Enrich multiple asteroids
     */
    enrichAsteroids(asteroids) {
        return asteroids.map(asteroid => this.enrichAsteroid(asteroid));
    },

    /**
     * Calculate impact probability (simplified)
     */
    calculateImpactProbability(asteroid) {
        // This is a simplified educational calculation
        // Real calculations are much more complex
        
        const riskScore = asteroid.riskScore || this.calculateRiskScore(asteroid);
        
        // Convert risk score to rough probability
        // Higher risk = higher probability
        const baseProbability = riskScore / 100;
        
        // Adjust for orbital data if available
        let adjustedProbability = baseProbability;
        
        if (asteroid.orbital_data) {
            const uncertainty = parseFloat(asteroid.orbital_data.orbit_uncertainty) || 0;
            // Higher uncertainty = lower confidence in trajectory
            adjustedProbability *= (1 - (uncertainty / 10));
        }
        
        // Express as 1 in X chance
        if (adjustedProbability > 0) {
            const oneInX = Math.round(1 / adjustedProbability);
            return {
                percentage: (adjustedProbability * 100).toFixed(6),
                oneInX: oneInX,
                display: oneInX > 1000000 ? `1 in ${(oneInX / 1000000).toFixed(1)}M` : `1 in ${oneInX.toLocaleString()}`
            };
        }
        
        return {
            percentage: '0.000001',
            oneInX: 1000000000,
            display: '1 in 1B+'
        };
    },

    /**
     * Get threat assessment
     */
    getThreatAssessment(asteroid) {
        const riskScore = asteroid.riskScore || this.calculateRiskScore(asteroid);
        const riskLevel = this.getRiskLevel(riskScore);
        
        const assessments = {
            critical: {
                threat: 'IMMINENT THREAT',
                action: 'Requires immediate tracking and potential deflection planning',
                emoji: '🔴'
            },
            high: {
                threat: 'SIGNIFICANT THREAT',
                action: 'Close monitoring required, contingency planning recommended',
                emoji: '🟠'
            },
            medium: {
                threat: 'MODERATE CONCERN',
                action: 'Regular monitoring and observation needed',
                emoji: '🟡'
            },
            low: {
                threat: 'LOW RISK',
                action: 'Routine tracking, no immediate concern',
                emoji: '🟢'
            }
        };
        
        return assessments[riskLevel];
    },

    /**
     * Format distance for display
     */
    formatDistance(kilometers) {
        const km = parseFloat(kilometers);
        
        if (km > 1000000) {
            return `${(km / 1000000).toFixed(2)} million km`;
        } else if (km > 1000) {
            return `${(km / 1000).toFixed(0)} thousand km`;
        } else {
            return `${km.toFixed(0)} km`;
        }
    },

    /**
     * Format velocity for display
     */
    formatVelocity(kmPerHour) {
        const kmh = parseFloat(kmPerHour);
        const kmPerSecond = kmh / 3600;
        
        return {
            kmh: kmh.toLocaleString(undefined, { maximumFractionDigits: 0 }),
            kms: kmPerSecond.toFixed(2),
            display: `${kmh.toLocaleString(undefined, { maximumFractionDigits: 0 })} km/h`
        };
    },

    /**
     * Format diameter for display
     */
    formatDiameter(asteroid) {
        if (!asteroid.estimated_diameter) return 'Unknown';
        
        const min = asteroid.estimated_diameter.kilometers.estimated_diameter_min;
        const max = asteroid.estimated_diameter.kilometers.estimated_diameter_max;
        const avg = (min + max) / 2;
        
        if (avg < 0.001) {
            return `${(avg * 1000).toFixed(1)} meters`;
        } else if (avg < 1) {
            return `${(avg * 1000).toFixed(0)} meters`;
        } else {
            return `${avg.toFixed(2)} km`;
        }
    },

    /**
     * Get size comparison
     */
    getSizeComparison(diameterKm) {
        const diameter = parseFloat(diameterKm);
        
        if (diameter >= 10) return '🏔️ Larger than Mount Everest';
        if (diameter >= 1) return '🏗️ Size of a large building';
        if (diameter >= 0.1) return '🏠 Size of a house';
        if (diameter >= 0.01) return '🚗 Size of a car';
        if (diameter >= 0.001) return '⚽ Size of a soccer ball';
        return '🎾 Size of a tennis ball';
    },

    /**
     * Calculate kinetic energy (simplified)
     */
    calculateKineticEnergy(asteroid) {
        if (!asteroid.estimated_diameter || !asteroid.close_approach_data) {
            return null;
        }
        
        // Average diameter in meters
        const diameterM = (asteroid.estimated_diameter.meters.estimated_diameter_min + 
                          asteroid.estimated_diameter.meters.estimated_diameter_max) / 2;
        
        // Assume spherical and rocky (density ~3000 kg/m³)
        const radius = diameterM / 2;
        const volume = (4/3) * Math.PI * Math.pow(radius, 3);
        const mass = volume * 3000; // kg
        
        // Velocity in m/s
        const velocityKmS = parseFloat(asteroid.close_approach_data[0].relative_velocity.kilometers_per_second);
        const velocityMS = velocityKmS * 1000;
        
        // KE = 1/2 * m * v²
        const kineticEnergy = 0.5 * mass * Math.pow(velocityMS, 2);
        
        // Convert to megatons of TNT (1 megaton = 4.184 × 10^15 joules)
        const megatons = kineticEnergy / (4.184e15);
        
        return {
            joules: kineticEnergy,
            megatons: megatons,
            display: megatons >= 1 
                ? `${megatons.toFixed(2)} megatons TNT`
                : `${(megatons * 1000).toFixed(2)} kilotons TNT`
        };
    },

    /**
     * Should create alert?
     */
    shouldAlert(asteroid, thresholdKm = CONFIG.ALERT_THRESHOLD_KM) {
        if (!asteroid.close_approach_data || asteroid.close_approach_data.length === 0) {
            return false;
        }
        
        const approach = asteroid.close_approach_data[0];
        const missDistanceKm = parseFloat(approach.miss_distance.kilometers);
        const riskScore = asteroid.riskScore || this.calculateRiskScore(asteroid);
        
        // Alert if close approach is within threshold OR risk score is high
        return missDistanceKm < thresholdKm || riskScore >= 60;
    }
};
