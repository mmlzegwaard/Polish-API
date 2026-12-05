// Database Management System
// Slaat PSE API data op in IndexedDB (browser storage)

class EnergyDatabase {
    constructor() {
        this.dbName = 'EnergyMarketDB';
        this.version = 1;
        this.db = null;
        this.storeName = 'electricityPrices';
    }

    // Open of maak database aan
    async init() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.dbName, this.version);

            request.onerror = () => reject(request.error);
            request.onsuccess = () => {
                this.db = request.result;
                resolve(this.db);
            };

            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                
                // Create object store if not exists
                if (!db.objectStoreNames.contains(this.storeName)) {
                    const store = db.createObjectStore(this.storeName, { keyPath: 'id', autoIncrement: true });
                    store.createIndex('dtime', 'dtime', { unique: false });
                    store.createIndex('timestamp', 'timestamp', { unique: false });
                }
            };
        });
    }

    // Voeg record toe aan database
    async addRecord(data) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([this.storeName], 'readwrite');
            const store = transaction.objectStore(this.storeName);
            
            const record = {
                ...data,
                timestamp: new Date().toISOString(),
                addedAt: new Date().getTime()
            };
            
            const request = store.add(record);
            request.onerror = () => reject(request.error);
            request.onsuccess = () => resolve(record);
        });
    }

    // Voeg meerdere records toe
    async addRecords(dataArray) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([this.storeName], 'readwrite');
            const store = transaction.objectStore(this.storeName);
            
            const added = [];
            dataArray.forEach(data => {
                const record = {
                    ...data,
                    timestamp: new Date().toISOString(),
                    addedAt: new Date().getTime()
                };
                const request = store.add(record);
                request.onsuccess = () => added.push(record);
            });
            
            transaction.onerror = () => reject(transaction.error);
            transaction.oncomplete = () => resolve(added);
        });
    }

    // Get all records
    async getAllRecords() {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([this.storeName], 'readonly');
            const store = transaction.objectStore(this.storeName);
            const request = store.getAll();

            request.onerror = () => reject(request.error);
            request.onsuccess = () => resolve(request.result);
        });
    }

    // Get record count
    async getRecordCount() {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([this.storeName], 'readonly');
            const store = transaction.objectStore(this.storeName);
            const request = store.count();

            request.onerror = () => reject(request.error);
            request.onsuccess = () => resolve(request.result);
        });
    }

    // Get database size estimation
    async getSize() {
        if (!navigator.storage || !navigator.storage.estimate) {
            return null;
        }
        return await navigator.storage.estimate();
    }

    // Clear all records
    async clearAll() {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([this.storeName], 'readwrite');
            const store = transaction.objectStore(this.storeName);
            const request = store.clear();

            request.onerror = () => reject(request.error);
            request.onsuccess = () => resolve('Database cleared');
        });
    }

    // Get latest records
    async getLatestRecords(limit = 100) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([this.storeName], 'readonly');
            const store = transaction.objectStore(this.storeName);
            const request = store.getAll();

            request.onerror = () => reject(request.error);
            request.onsuccess = () => {
                const records = request.result;
                const sorted = records.sort((a, b) => b.addedAt - a.addedAt).slice(0, limit);
                resolve(sorted);
            };
        });
    }

    // Get records by date range
    async getRecordsByDateRange(startDate, endDate) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([this.storeName], 'readonly');
            const store = transaction.objectStore(this.storeName);
            const index = store.index('timestamp');
            const range = IDBKeyRange.bound(startDate.toISOString(), endDate.toISOString());
            const request = index.getAll(range);

            request.onerror = () => reject(request.error);
            request.onsuccess = () => resolve(request.result);
        });
    }

    // Get statistics
    async getStatistics() {
        const records = await this.getAllRecords();
        
        if (records.length === 0) {
            return {
                totalRecords: 0,
                averagePrice: 0,
                minPrice: 0,
                maxPrice: 0,
                firstRecord: null,
                lastRecord: null,
                pricesBySource: {}
            };
        }

        const prices = records.map(r => parseFloat(r.rce_pln || 0)).filter(p => p > 0);
        
        return {
            totalRecords: records.length,
            averagePrice: (prices.reduce((a, b) => a + b, 0) / prices.length).toFixed(2),
            minPrice: Math.min(...prices).toFixed(2),
            maxPrice: Math.max(...prices).toFixed(2),
            firstRecord: records[0],
            lastRecord: records[records.length - 1],
            oldestTime: records[0]?.dtime,
            newestTime: records[records.length - 1]?.dtime
        };
    }
}

// Global database instance
let energyDB = null;

// Initialize database
async function initializeDatabase() {
    try {
        energyDB = new EnergyDatabase();
        await energyDB.init();
        console.log('Database initialized successfully');
        return energyDB;
    } catch (error) {
        console.error('Database initialization failed:', error);
        return null;
    }
}

// Fetch and store data
async function fetchAndStoreData() {
    try {
        const response = await fetch('https://api.raporty.pse.pl/api/rce-pln?$first=192&$orderby=dtime%20desc');
        if (!response.ok) throw new Error(`API Error: ${response.status}`);
        
        const data = await response.json();
        
        if (data.value && Array.isArray(data.value)) {
            // Check for duplicates before adding
            const existingRecords = await energyDB.getAllRecords();
            const existingDtimes = new Set(existingRecords.map(r => r.dtime));
            
            const newRecords = data.value.filter(item => !existingDtimes.has(item.dtime));
            
            if (newRecords.length > 0) {
                await energyDB.addRecords(newRecords);
                console.log(`Added ${newRecords.length} new records to database`);
            }
            
            return { 
                added: newRecords.length, 
                total: (await energyDB.getRecordCount())
            };
        }
    } catch (error) {
        console.error('Error fetching and storing data:', error);
        return { error: error.message };
    }
}

// Export data as JSON
async function exportDatabaseAsJSON() {
    try {
        const records = await energyDB.getAllRecords();
        const json = JSON.stringify(records, null, 2);
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `energy-database-${new Date().toISOString().split('T')[0]}.json`;
        link.click();
        URL.revokeObjectURL(url);
    } catch (error) {
        console.error('Error exporting database:', error);
    }
}

// Export data as CSV
async function exportDatabaseAsCSV() {
    try {
        const records = await energyDB.getAllRecords();
        
        if (records.length === 0) {
            alert('Database is leeg');
            return;
        }

        const headers = Object.keys(records[0]);
        const csv = [
            headers.join(','),
            ...records.map(r => headers.map(h => {
                const val = r[h];
                return typeof val === 'string' && val.includes(',') ? `"${val}"` : val;
            }).join(','))
        ].join('\n');

        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `energy-database-${new Date().toISOString().split('T')[0]}.csv`;
        link.click();
        URL.revokeObjectURL(url);
    } catch (error) {
        console.error('Error exporting CSV:', error);
    }
}

// Initialize when module loads
if (typeof window !== 'undefined') {
    window.addEventListener('load', () => {
        initializeDatabase().then(() => {
            console.log('Energy database ready');
        });
    });
}
