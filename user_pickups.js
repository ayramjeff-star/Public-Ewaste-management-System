document.addEventListener('DOMContentLoaded', () => {
    const pickupFormContainer = document.querySelector('.pickup-form');
    const orderButtons = document.querySelectorAll('.order-btn');
    const pickupForm = document.getElementById('pickup-request-form');
    const resultDiv = document.getElementById('pickupResult');

    // Show form and set the waste type based on the clicked card
    orderButtons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            const card = e.target.closest('.card');
            const itemElement = card.querySelector('p');
            
            if (!itemElement) return; // Defensive check

            const itemType = itemElement.textContent;
            
            document.getElementById('wasteType').value = itemType;
            pickupFormContainer.style.display = 'block';
            pickupFormContainer.scrollIntoView({ behavior: 'smooth' });
        });
    });

    // Handle form submission
    pickupForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const payload = {
            action: 'create',
            name: document.getElementById('name').value,
            phone: document.getElementById('phone').value,
            address: document.getElementById('address').value,
            wasteType: document.getElementById('wasteType').value,
            date: document.getElementById('date').value
        };

        try {
            const response = await fetch('/api/pickups', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const result = await response.json();

            if (result.success) {
                resultDiv.innerHTML = '<p class="success">Pickup request submitted successfully!</p>';
                pickupForm.reset();
                setTimeout(() => { pickupFormContainer.style.display = 'none'; }, 3000);
            } else {
                resultDiv.innerHTML = `<p class="error">Error: ${result.message || 'Could not submit request'}</p>`;
            }
        } catch (error) {
            console.error('Submission error:', error);
            resultDiv.innerHTML = '<p class="error">A server error occurred.</p>';
        }
    });
});