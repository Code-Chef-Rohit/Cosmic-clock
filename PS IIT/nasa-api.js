// NASA API Integration
const nasaAPI = {
    /**
     * Fetch Near-Earth Objects feed for a date range
     */
    async getFeed(startDate, endDate) {
        const url = `${CONFIG.NASA_BASE_URL}/feed?start_date=${startDate}&end_date=${endDate}&api_key=${CONFIG.NASA_API_KEY}`;
        
        try {
            const response = await fetch(url);
            
            if (!response.ok) {
                throw new Error(`NASA API Error: ${response.status} ${response.statusText}`);
            }
            
            const data = await response.json();
            return this.processFeedData(data);
        } catch (error) {
            console.error('Error fetching NASA feed:', error);
            throw error;
        }
    },

    /**
     * Process and flatten feed data
     */
    processFeedData(data) {
        const asteroids = [];
        const nearEarthObjects = data.near_earth_objects;
        
        // Flatten the date-grouped structure
        for (const date in nearEarthObjects) {
            nearEarthObjects[date].forEach(neo => {
                asteroids.push(neo);
            });
        }
        
        return {
            elementCount: data.element_count,
            asteroids: asteroids
        };
    },

    /**
     * Lookup specific asteroid by ID
     */
    async lookupAsteroid(asteroidId) {
        const url = `${CONFIG.NASA_BASE_URL}/neo/${asteroidId}?api_key=${CONFIG.NASA_API_KEY}`;
        
        try {
            const response = await fetch(url);
            
            if (!response.ok) {
                throw new Error(`NASA API Error: ${response.status}`);
            }
            
            return await response.json();
        } catch (error) {
            console.error('Error looking up asteroid:', error);
            throw error;
        }
    },

    /**
     * Browse all NEOs with pagination
     */
    async browseNeos(page = 0, size = 20) {
        const url = `${CONFIG.NASA_BASE_URL}/neo/browse?page=${page}&size=${size}&api_key=${CONFIG.NASA_API_KEY}`;
        
        try {
            const response = await fetch(url);
            
            if (!response.ok) {
                throw new Error(`NASA API Error: ${response.status}`);
            }
            
            const data = await response.json();
            
            return {
                total: data.page.total_elements,
                page: data.page.number,
                size: data.page.size,
                totalPages: data.page.total_pages,
                asteroids: data.near_earth_objects
            };
        } catch (error) {
            console.error('Error browsing NEOs:', error);
            throw error;
        }
    },

    /**
     * Get today's asteroids
     */
    async getToday() {
        const today = this.formatDate(new Date());
        return this.getFeed(today, today);
    },

    /**
     * Get asteroids for the next N days
     */
    async getUpcoming(days = 7) {
        const start = new Date();
        const end = new Date();
        end.setDate(end.getDate() + days);
        
        return this.getFeed(
            this.formatDate(start),
            this.formatDate(end)
        );
    },

    /**
     * Format date to YYYY-MM-DD
     */
    formatDate(date) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    },

    /**
     * Get statistics from asteroids
     */
    getStatistics(asteroids) {
        const stats = {
            total: asteroids.length,
            hazardous: 0,
            closestDistance: Infinity,
            closestAsteroid: null,
            fastestSpeed: 0,
            fastestAsteroid: null,
            largestDiameter: 0,
            largestAsteroid: null,
            criticalRisk: 0,
            highRisk: 0,
            mediumRisk: 0,
            lowRisk: 0
        };

        asteroids.forEach(asteroid => {
            // Count hazardous
            if (asteroid.is_potentially_hazardous_asteroid) {
                stats.hazardous++;
            }

            // Find closest approach
            if (asteroid.close_approach_data && asteroid.close_approach_data.length > 0) {
                const approach = asteroid.close_approach_data[0];
                const distance = parseFloat(approach.miss_distance.kilometers);
                
                if (distance < stats.closestDistance) {
                    stats.closestDistance = distance;
                    stats.closestAsteroid = asteroid;
                }

                // Find fastest
                const speed = parseFloat(approach.relative_velocity.kilometers_per_hour);
                if (speed > stats.fastestSpeed) {
                    stats.fastestSpeed = speed;
                    stats.fastestAsteroid = asteroid;
                }
            }

            // Find largest
            if (asteroid.estimated_diameter) {
                const diameter = asteroid.estimated_diameter.kilometers.estimated_diameter_max;
                if (diameter > stats.largestDiameter) {
                    stats.largestDiameter = diameter;
                    stats.largestAsteroid = asteroid;
                }
            }

            // Count by risk level
            if (asteroid.riskScore) {
                if (asteroid.riskScore >= 80) stats.criticalRisk++;
                else if (asteroid.riskScore >= 60) stats.highRisk++;
                else if (asteroid.riskScore >= 40) stats.mediumRisk++;
                else stats.lowRisk++;
            }
        });

        return stats;
    },

    /**
     * Filter asteroids by criteria
     */
    filterAsteroids(asteroids, filters) {
        return asteroids.filter(asteroid => {
            // Risk level filter
            if (filters.riskLevel && filters.riskLevel !== 'all') {
                const score = asteroid.riskScore || 0;
                
                switch (filters.riskLevel) {
                    case 'critical':
                        if (score < 80) return false;
                        break;
                    case 'high':
                        if (score < 60 || score >= 80) return false;
                        break;
                    case 'medium':
                        if (score < 40 || score >= 60) return false;
                        break;
                    case 'low':
                        if (score >= 40) return false;
                        break;
                }
            }

            // Hazardous filter
            if (filters.hazardousOnly && !asteroid.is_potentially_hazardous_asteroid) {
                return false;
            }

            return true;
        });
    },

    /**
     * Sort asteroids
     */
    sortAsteroids(asteroids, sortBy = 'risk') {
        const sorted = [...asteroids];
        
        switch (sortBy) {
            case 'risk':
                sorted.sort((a, b) => (b.riskScore || 0) - (a.riskScore || 0));
                break;
            case 'distance':
                sorted.sort((a, b) => {
                    const distA = parseFloat(a.close_approach_data[0]?.miss_distance?.kilometers || Infinity);
                    const distB = parseFloat(b.close_approach_data[0]?.miss_distance?.kilometers || Infinity);
                    return distA - distB;
                });
                break;
            case 'size':
                sorted.sort((a, b) => {
                    const sizeA = a.estimated_diameter?.kilometers?.estimated_diameter_max || 0;
                    const sizeB = b.estimated_diameter?.kilometers?.estimated_diameter_max || 0;
                    return sizeB - sizeA;
                });
                break;
            case 'date':
                sorted.sort((a, b) => {
                    const dateA = new Date(a.close_approach_data[0]?.close_approach_date || 0);
                    const dateB = new Date(b.close_approach_data[0]?.close_approach_date || 0);
                    return dateA - dateB;
                });
                break;
        }
        
        return sorted;
    }
};
