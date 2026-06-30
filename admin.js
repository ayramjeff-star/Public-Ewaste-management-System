const API_BASE = '.';
let pollingInterval = null;

// Check if already logged in
document.addEventListener('DOMContentLoaded', async () => {
    // Apply theme on load
    const savedTheme = localStorage.getItem('theme') || 'dark';
    if (savedTheme === 'light') {
        document.body.classList.add('light-theme');
    }

    const result = { loggedIn: localStorage.getItem('userLoggedIn') === 'true' };

    if (result.loggedIn) {
        showAdminPanel();
    } else {
        showLoginForm();
    }

    // Settings modal listeners
    const settingsBtn = document.getElementById('settings-btn');
    const settingsModal = document.getElementById('settings-modal');
    const closeSettingsBtn = document.getElementById('close-settings-btn');
    const themeToggle = document.getElementById('theme-toggle');

    if (settingsBtn) {
        settingsBtn.addEventListener('click', () => {
            if (localStorage.getItem('userLoggedIn') === 'true') {
                try {
                    const userData = JSON.parse(localStorage.getItem('userData')) || {};
                    const sName = document.getElementById('settings-name');
                    if (sName) sName.textContent = userData.name || '--';
                    const sEmail = document.getElementById('settings-email');
                    if (sEmail) sEmail.textContent = userData.email || '--';
                } catch(e) {
                    console.error("Error reading admin details:", e);
                }
            }
            themeToggle.checked = document.body.classList.contains('light-theme');
            settingsModal.style.display = 'flex';
        });
    }

    if (closeSettingsBtn) {
        closeSettingsBtn.addEventListener('click', () => {
            const isLightTheme = themeToggle.checked;
            if (isLightTheme) {
                document.body.classList.add('light-theme');
                localStorage.setItem('theme', 'light');
            } else {
                document.body.classList.remove('light-theme');
                localStorage.setItem('theme', 'dark');
            }
            settingsModal.style.display = 'none';
        });
    }

    // Login form handler
    document.getElementById('login-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const password = document.getElementById('admin-password').value;
        
        const response = await fetch(`${API_BASE}/api/admin`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'login', password })
        });
        const result = await response.json();

        if (result.success) {
            localStorage.setItem('userLoggedIn', 'true');
            localStorage.setItem('userData', JSON.stringify({ name: 'System Admin', email: 'admin@ewaste.com', role: 'admin' }));
            showAdminPanel();
        } else {
            document.getElementById('login-error').textContent = result.message || 'Invalid password!';
        }
    });

    // Logout button handler
    document.getElementById('logout-btn').addEventListener('click', async () => {
        await fetch(`${API_BASE}/api/admin`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'logout' })
        });
        localStorage.removeItem('userLoggedIn');
        localStorage.removeItem('userData');
        showLoginForm();
    });
});

function showLoginForm() {
    document.getElementById('loginContainer').style.display = 'flex';
    document.getElementById('adminContent').style.display = 'none';
    document.getElementById('logout-btn').style.display = 'none';
    if (document.getElementById('settings-btn')) {
        document.getElementById('settings-btn').style.display = 'none';
    }
    if (pollingInterval) {
        clearInterval(pollingInterval);
        pollingInterval = null;
    }
}

function showAdminPanel() {
    document.getElementById('loginContainer').style.display = 'none';
    document.getElementById('adminContent').style.display = 'block';
    document.getElementById('logout-btn').style.display = 'block';
    if (document.getElementById('settings-btn')) {
        document.getElementById('settings-btn').style.display = 'block';
    }
    
    // Load once immediately
    loadBookings();
    
    // Setup short-polling for real-time dashboard updates every 2 seconds
    if (!pollingInterval) {
        pollingInterval = setInterval(loadBookings, 2000);
    }
}

// Load Bookings & Compute Statistics
async function loadBookings() {
    try {
        const response = await fetch(`${API_BASE}/api/pickups`);
        const bookings = await response.json();
        
        if (bookings.error) {
            console.error('API Error:', bookings.error);
            return;
        }

        updateStatistics(bookings);

        const tbody = document.querySelector('#pickups-table tbody');
        if (!tbody) return;

        if (bookings.length === 0) {
            tbody.innerHTML = '<tr><td colspan="11" style="text-align: center; color: var(--text-muted);">No booking requests found.</td></tr>';
            return;
        }

        tbody.innerHTML = '';
        bookings.forEach(p => {
            const row = document.createElement('tr');
            
            // Format status badge
            const statusClass = `status-${p.status}`;
            const statusBadge = `<span class="status-badge ${statusClass}">${p.status}</span>`;
            
            // Format driver assignment
            const driver = p.driver_name ? `<strong>${p.driver_name}</strong>` : '<span style="color: var(--text-muted); font-style: italic;">Unassigned</span>';
            
            // Action button logic
            let actions = 'N/A';
            if (p.status === 'pending') {
                actions = `<button onclick="updateStatus('${p.id}', 'accepted')" class="btn-submit" style="padding: 6px 12px; font-size: 0.8rem; width: auto; background: var(--accent-blue); color: white;">Allocate</button>`;
            } else if (p.status === 'accepted') {
                actions = `<button onclick="updateStatus('${p.id}', 'completed')" class="btn-submit" style="padding: 6px 12px; font-size: 0.8rem; width: auto; background: var(--accent-green); color: var(--bg-primary);">Complete</button>`;
            }

            // Geolocation link
            const lat = parseFloat(p.latitude);
            const lng = parseFloat(p.longitude);
            const geoLink = (!isNaN(lat) && !isNaN(lng)) ? 
                `<a href="https://www.google.com/maps/search/?api=1&query=${lat},${lng}" target="_blank" class="map-btn">&#128205; ${lat.toFixed(4)}, ${lng.toFixed(4)}</a>` :
                '<span style="color: var(--text-muted);">Unavailable</span>';

            row.innerHTML = `
                <td><strong>${p.name}</strong></td>
                <td>${p.phone}</td>
                <td>${p.address}</td>
                <td>${p.waste_type}</td>
                <td>${p.vehicle_type}</td>
                <td>${p.booking_date}</td>
                <td>${geoLink}</td>
                <td>${statusBadge}</td>
                <td>${driver}</td>
                <td style="font-size: 0.85rem; color: var(--text-muted);">${new Date(p.created_at).toLocaleString()}</td>
                <td>
                    <div style="display: flex; gap: 8px;">
                        ${actions}
                        <button onclick="deleteBooking('${p.id}')" class="btn-red">Delete</button>
                    </div>
                </td>
            `;
            tbody.appendChild(row);
        });
    } catch (error) {
        console.error('Error loading bookings:', error);
    }
}

// Compute stats
function updateStatistics(bookings) {
    let total = bookings.length;
    let pending = 0;
    let accepted = 0;
    let completed = 0;

    bookings.forEach(b => {
        if (b.status === 'pending') pending++;
        else if (b.status === 'accepted') accepted++;
        else if (b.status === 'completed') completed++;
    });

    document.getElementById('stats-total').textContent = total;
    document.getElementById('stats-pending').textContent = pending;
    document.getElementById('stats-accepted').textContent = accepted;
    document.getElementById('stats-completed').textContent = completed;
}

// Update Booking Status
async function updateStatus(id, status) {
    try {
        await fetch(`${API_BASE}/api/pickups`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'update_status', id, status })
        });
        loadBookings();
    } catch (error) {
        console.error('Error updating status:', error);
    }
}

// Delete Booking
async function deleteBooking(id) {
    if (confirm('Are you sure you want to delete this booking?')) {
        try {
            await fetch(`${API_BASE}/api/pickups`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'delete', id })
            });
            loadBookings();
        } catch (error) {
            console.error('Error deleting booking:', error);
        }
    }
}

// Download Bookings as CSV
document.getElementById('download-orders-btn').addEventListener('click', async () => {
    try {
        const response = await fetch(`${API_BASE}/api/pickups`);
        const bookings = await response.json();

        let csv = 'Client Name,Phone,Address,Waste Type,Vehicle Requested,Pickup Date,Latitude,Longitude,Status,Driver,Created At\n';
        
        bookings.forEach(p => {
            csv += `"${p.name}","${p.phone}","${p.address}","${p.waste_type}","${p.vehicle_type}","${p.booking_date}","${p.latitude}","${p.longitude}","${p.status}","${p.driver_name || 'None'}","${new Date(p.created_at).toISOString()}"\n`;
        });

        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'e-waste-bookings.csv';
        a.click();
        URL.revokeObjectURL(url);
    } catch (error) {
        console.error('Error downloading bookings:', error);
    }
});