document.addEventListener('DOMContentLoaded', () => {
    const authForm = document.getElementById('auth-form');
    const authTitle = document.getElementById('auth-title');
    const authSubmit = document.getElementById('auth-submit');
    const signupFields = document.getElementById('signup-fields');
    const forgotFields = document.getElementById('forgot-fields');
    const toggleContainer = document.getElementById('toggle-container');
    const forgotToggleContainer = document.getElementById('forgot-toggle-container');
    const authError = document.getElementById('auth-error');

    const userNameInput = document.getElementById('user-name');
    const userPasswordInput = document.getElementById('user-password');
    const nameValidationMsg = document.getElementById('name-validation-msg');
    const passwordValidationMsg = document.getElementById('password-validation-msg');

    const validateName = (name) => {
        const trimmed = name.trim();
        const allowedCharsRegex = /^[A-Za-zÀ-ÖØ-öø-ÿ\s'-]*$/;
        const onlyAllowed = allowedCharsRegex.test(name);
        
        const parts = trimmed.split(/[\s-]+/).filter(p => p.length > 0);
        const hasMinParts = parts.length >= 2;
        const eachPartMinLength = parts.every(part => /^[A-Za-zÀ-ÖØ-öø-ÿ']{2,}$/.test(part));
        const partsValid = hasMinParts && eachPartMinLength;

        return {
            onlyAllowed: onlyAllowed && trimmed.length > 0,
            partsValid: partsValid
        };
    };

    const validatePassword = (password) => {
        const hasLength = password.length >= 8;
        const hasUpper = /[A-Z]/.test(password);
        const hasLower = /[a-z]/.test(password);
        const hasNumber = /\d/.test(password);
        const hasSpecial = /[^A-Za-z0-9]/.test(password);

        return {
            hasLength,
            hasUpper,
            hasLower,
            hasNumber,
            hasSpecial
        };
    };

    const updateRuleUI = (elementId, isValid) => {
        const li = document.getElementById(elementId);
        if (!li) return;
        const iconSpan = li.querySelector('.icon');
        if (isValid) {
            li.style.color = '#31df88';
            if (iconSpan) iconSpan.textContent = '✔️';
        } else {
            li.style.color = '#ef4444';
            if (iconSpan) iconSpan.textContent = '❌';
        }
    };

    // Detect initial state based on the URL
    let mode = window.location.pathname.includes('signup.html') ? 'signup' : 'login';

    const updateUI = () => {
        authError.textContent = '';
        if (nameValidationMsg) nameValidationMsg.style.display = 'none';
        if (passwordValidationMsg) passwordValidationMsg.style.display = 'none';
        if (mode === 'login') {
            authTitle.textContent = 'User Login';
            document.getElementById('auth-desc').textContent = 'Welcome back! Please enter your details to access your account and manage your pickups.';
            authSubmit.textContent = 'Login';
            signupFields.style.display = 'none';
            forgotFields.style.display = 'none';
            document.getElementById('user-password').placeholder = 'Password';
            toggleContainer.innerHTML = 'Don\'t have an account? <a href="#" id="toggle-link">Sign Up</a>';
            forgotToggleContainer.style.display = 'block';
            
            document.getElementById('toggle-link').addEventListener('click', (e) => {
                e.preventDefault();
                mode = 'signup';
                updateUI();
            });
            document.getElementById('forgot-link').addEventListener('click', (e) => {
                e.preventDefault();
                mode = 'forgot';
                updateUI();
            });
        } else if (mode === 'signup') {
            authTitle.textContent = 'User Sign Up';
            document.getElementById('auth-desc').textContent = 'Join our community today! Create an account to start scheduling your e-waste pickups.';
            authSubmit.textContent = 'Sign Up';
            signupFields.style.display = 'block';
            forgotFields.style.display = 'none';
            document.getElementById('user-password').placeholder = 'Password';
            toggleContainer.innerHTML = 'Already have an account? <a href="#" id="toggle-link">Login</a>';
            forgotToggleContainer.style.display = 'none';
            
            document.getElementById('toggle-link').addEventListener('click', (e) => {
                e.preventDefault();
                mode = 'login';
                updateUI();
            });
        } else if (mode === 'forgot') {
            authTitle.textContent = 'Reset Password';
            document.getElementById('auth-desc').textContent = 'Enter your email and your new desired password to reset your access credentials.';
            authSubmit.textContent = 'Reset Password';
            signupFields.style.display = 'none';
            forgotFields.style.display = 'block';
            document.getElementById('user-password').placeholder = 'New Password';
            toggleContainer.innerHTML = '<a href="#" id="toggle-link">Back to Login</a>';
            forgotToggleContainer.style.display = 'none';
            
            document.getElementById('toggle-link').addEventListener('click', (e) => {
                e.preventDefault();
                mode = 'login';
                updateUI();
            });
        }
    };

    // Run once on load to set the correct view
    updateUI();

    // Handle showing/hiding driver fields
    const userRole = document.getElementById('user-role');
    const driverFields = document.getElementById('driver-fields');
    if (userRole) {
        userRole.addEventListener('change', () => {
            if (userRole.value === 'driver') {
                driverFields.style.display = 'block';
            } else {
                driverFields.style.display = 'none';
            }
        });
    }

    if (userNameInput) {
        const runNameValidation = () => {
            if (mode === 'signup') {
                nameValidationMsg.style.display = 'block';
                const name = userNameInput.value;
                const status = validateName(name);
                updateRuleUI('name-rule-chars', status.onlyAllowed);
                updateRuleUI('name-rule-parts', status.partsValid);
            } else {
                nameValidationMsg.style.display = 'none';
            }
        };
        userNameInput.addEventListener('input', runNameValidation);
        userNameInput.addEventListener('focus', runNameValidation);
    }

    if (userPasswordInput) {
        const runPasswordValidation = () => {
            if (mode === 'signup' || mode === 'forgot') {
                passwordValidationMsg.style.display = 'block';
                const pwd = userPasswordInput.value;
                const status = validatePassword(pwd);
                updateRuleUI('pwd-rule-length', status.hasLength);
                updateRuleUI('pwd-rule-upper', status.hasUpper);
                updateRuleUI('pwd-rule-lower', status.hasLower);
                updateRuleUI('pwd-rule-number', status.hasNumber);
                updateRuleUI('pwd-rule-special', status.hasSpecial);
            } else {
                passwordValidationMsg.style.display = 'none';
            }
        };
        userPasswordInput.addEventListener('input', runPasswordValidation);
        userPasswordInput.addEventListener('focus', runPasswordValidation);
    }

    authForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('user-email').value;
        const password = document.getElementById('user-password').value;
        
        const payload = {
            email,
            password,
            action: mode
        };

        if (mode === 'signup') {
            payload.name = document.getElementById('user-name').value;
            payload.role = document.getElementById('user-role').value;
            if (!payload.name) {
                authError.textContent = 'Please enter your name!';
                return;
            }
            // Enforce real name validation
            const nameStatus = validateName(payload.name);
            if (!nameStatus.onlyAllowed || !nameStatus.partsValid) {
                authError.textContent = 'Please enter a valid real full name (only letters, spaces, hyphens, and apostrophes; at least first and last name, minimum 2 letters each).';
                nameValidationMsg.style.display = 'block';
                return;
            }
            
            // Enforce password validation
            const pwdStatus = validatePassword(password);
            if (!pwdStatus.hasLength || !pwdStatus.hasUpper || !pwdStatus.hasLower || !pwdStatus.hasNumber || !pwdStatus.hasSpecial) {
                authError.textContent = 'Please ensure your password meets all strength requirements.';
                passwordValidationMsg.style.display = 'block';
                return;
            }

            if (payload.role === 'driver') {
                payload.vehicle_type = document.getElementById('vehicle-type').value;
            }
        } else if (mode === 'forgot') {
            const confirmPassword = document.getElementById('user-confirm-password').value;
            if (password !== confirmPassword) {
                authError.textContent = 'Passwords do not match!';
                return;
            }
            // Enforce password validation in forgot mode too
            const pwdStatus = validatePassword(password);
            if (!pwdStatus.hasLength || !pwdStatus.hasUpper || !pwdStatus.hasLower || !pwdStatus.hasNumber || !pwdStatus.hasSpecial) {
                authError.textContent = 'Please ensure your new password meets all strength requirements.';
                passwordValidationMsg.style.display = 'block';
                return;
            }
        }

        try {
            const response = await fetch('/api/auth', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const result = await response.json();

            if (result.success) {
                if (mode === 'forgot') {
                    authError.innerHTML = '<p style="color: #31df88; font-weight: bold; text-align: center;">Password reset successfully! Redirecting to login...</p>';
                    setTimeout(() => {
                        mode = 'login';
                        updateUI();
                        document.getElementById('user-password').value = '';
                        document.getElementById('user-confirm-password').value = '';
                    }, 2000);
                } else {
                    localStorage.setItem('userLoggedIn', 'true');
                    localStorage.setItem('userData', JSON.stringify(result.user));
                    if (mode === 'login') {
                        window.location.href = 'index.html';
                    } else {
                        window.location.href = 'welcome.html';
                    }
                }
            } else {
                authError.textContent = result.message;
            }
        } catch (error) {
            authError.textContent = 'An error occurred. Please try again later.';
            console.error('Auth error:', error);
        }
    });
});