"""SQLite data layer for QueueLess AI.

Uses the stdlib sqlite3 module only (no ORM) so the whole backend installs
in seconds with just fastapi + uvicorn - important when a judge has to
`pip install` live during a demo.
"""
import os
import shutil
import sqlite3
import tempfile
import random
import datetime
from pathlib import Path
import threading
from contextlib import contextmanager

BUNDLED_DB = Path(__file__).resolve().parent.parent / "queueless.db"


def _resolve_db_path():
    """Where to keep the SQLite file.

    Normally that is next to the backend package. Serverless hosts ship the
    code on a read-only filesystem, though, and SQLite needs to write even
    when it is only re-applying the schema - so fall back to the temp
    directory there, carrying the seeded database over if one was deployed
    (a copy is cheaper than a reseed). QUEUELESS_DB overrides both.
    """
    override = os.environ.get("QUEUELESS_DB")
    if override:
        return Path(override)
    if os.access(BUNDLED_DB.parent, os.W_OK):
        return BUNDLED_DB
    writable = Path(tempfile.gettempdir()) / "queueless.db"
    if BUNDLED_DB.exists() and not writable.exists():
        shutil.copyfile(BUNDLED_DB, writable)
        writable.chmod(0o644)  # copyfile keeps content only, but be explicit
    return writable


DB_PATH = _resolve_db_path()

CATEGORY_BASE_PRIORITY = {
    "emergency": 1000,
    "pregnant": 500,
    "disabled": 450,
    "elderly": 400,
    "normal": 100,
}

# Bump when the schema or seed shape changes — init_db() rebuilds the demo
# database automatically instead of failing on an old file.
SCHEMA_VERSION = 4

# What a person waiting in each kind of venue is called, so seeded queues
# don't call a diner at a restaurant a "patient".
WAITER_NOUN = {
    "hospital": "Patient",
    "bank": "Customer",
    "restaurant": "Guest",
    "college": "Student",
    "govt": "Applicant",
    "salon": "Client",
    "service": "Customer",
    "retail": "Shopper",
}

SCHEMA = """
CREATE TABLE IF NOT EXISTS hospitals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    city TEXT NOT NULL,
    address TEXT,
    category TEXT NOT NULL DEFAULT 'hospital',
    icon TEXT NOT NULL DEFAULT '🏥',
    specialty_tags TEXT,
    rating REAL DEFAULT 4.5,
    open_time TEXT DEFAULT '08:00',
    close_time TEXT DEFAULT '21:00',
    phone TEXT
);

CREATE TABLE IF NOT EXISTS departments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    hospital_id INTEGER NOT NULL REFERENCES hospitals(id),
    name TEXT NOT NULL,
    icon TEXT DEFAULT '\U0001FA7A',
    counters INTEGER DEFAULT 2,
    avg_service_min REAL DEFAULT 6.0
);

CREATE TABLE IF NOT EXISTS tokens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    token_number INTEGER NOT NULL,
    department_id INTEGER NOT NULL REFERENCES departments(id),
    patient_name TEXT,
    phone TEXT,
    priority_category TEXT DEFAULT 'normal',
    status TEXT DEFAULT 'waiting',
    joined_at TEXT NOT NULL,
    called_at TEXT,
    served_at TEXT,
    last_seen_at TEXT,
    alert_stage INTEGER NOT NULL DEFAULT 0,
    priority_claimed TEXT,
    priority_verified INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS queue_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    department_id INTEGER NOT NULL,
    event_type TEXT NOT NULL,
    event_time TEXT NOT NULL,
    hour_of_day INTEGER NOT NULL,
    weekday INTEGER NOT NULL,
    service_minutes REAL
);

CREATE TABLE IF NOT EXISTS chat_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL,
    role TEXT NOT NULL,
    message TEXT NOT NULL,
    intent TEXT,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS callbacks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    country_code TEXT NOT NULL DEFAULT '+91',
    phone TEXT NOT NULL,
    topic TEXT NOT NULL DEFAULT 'general',
    hospital_id INTEGER REFERENCES hospitals(id),
    language TEXT NOT NULL DEFAULT 'en',
    when_pref TEXT NOT NULL DEFAULT 'now',
    scheduled_for TEXT,
    notes TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    attempts INTEGER NOT NULL DEFAULT 0,
    last_error TEXT,
    requested_at TEXT NOT NULL,
    called_at TEXT,
    completed_at TEXT
);

CREATE TABLE IF NOT EXISTS chat_state (
    session_id TEXT PRIMARY KEY,
    flow TEXT NOT NULL,
    step TEXT,
    data TEXT,
    updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_callbacks_status ON callbacks(status, requested_at);
CREATE INDEX IF NOT EXISTS idx_tokens_dept_status ON tokens(department_id, status);
CREATE INDEX IF NOT EXISTS idx_events_dept_hour ON queue_events(department_id, hour_of_day);
"""

VENUE_SEED = [
    # ── Hospitals & clinics ──────────────────────────────────────────
    {
        "name": "City General Hospital", "city": "Mumbai", "category": "hospital", "icon": "🏥",
        "address": "Linking Road, Bandra West",
        "specialty_tags": "Multi-specialty,Emergency,OPD", "rating": 4.6, "phone": "022-4000-1000",
        "departments": [("General OPD", "🩺", 3, 6.5), ("Emergency", "🚑", 2, 9.0), ("Pharmacy", "💊", 2, 3.0)],
    },
    {
        "name": "AIIMS Delhi", "city": "New Delhi", "category": "hospital", "icon": "🏥",
        "address": "Ansari Nagar, New Delhi",
        "specialty_tags": "Multi-specialty,Research,Emergency", "rating": 4.5, "phone": "011-2658-8500",
        "departments": [("General OPD", "🩺", 5, 7.0), ("Cardiology", "❤️", 3, 11.0), ("Emergency", "🚑", 3, 8.5)],
    },
    {
        "name": "Apollo Hospitals", "city": "Chennai", "category": "hospital", "icon": "🏥",
        "address": "Greams Lane, Thousand Lights",
        "specialty_tags": "Multi-specialty,Cardiology,Oncology", "rating": 4.7, "phone": "044-2829-3333",
        "departments": [("General OPD", "🩺", 4, 6.0), ("Oncology", "🎗️", 2, 14.0), ("Lab & Diagnostics", "🧪", 3, 4.0)],
    },
    {
        "name": "Fortis Hospital", "city": "Bengaluru", "category": "hospital", "icon": "🏥",
        "address": "Bannerghatta Road",
        "specialty_tags": "Multi-specialty,Orthopedics,Neurology", "rating": 4.4, "phone": "080-6621-4444",
        "departments": [("General OPD", "🩺", 3, 6.5), ("Orthopedics", "🦴", 2, 12.0), ("Pharmacy", "💊", 2, 3.5)],
    },
    {
        "name": "Manipal Hospital", "city": "Pune", "category": "hospital", "icon": "🏥",
        "address": "Baner Road",
        "specialty_tags": "Multi-specialty,Pediatrics,Maternity", "rating": 4.5, "phone": "020-3987-1000",
        "departments": [("General OPD", "🩺", 3, 6.0), ("Pediatrics", "👶", 2, 8.0), ("Maternity", "🤰", 2, 10.0)],
    },
    {
        "name": "Sarvodaya Hospital", "city": "Faridabad", "category": "hospital", "icon": "🏥",
        "address": "Sector 8, Faridabad",
        "specialty_tags": "Multi-specialty,Emergency,General", "rating": 4.2, "phone": "0129-402-2222",
        "departments": [("General OPD", "🩺", 2, 7.0), ("Emergency", "🚑", 2, 9.5)],
    },
    {
        "name": "Government District Hospital", "city": "Lucknow", "category": "hospital", "icon": "🏥",
        "address": "Vidhan Sabha Marg",
        "specialty_tags": "General,Free OPD,Emergency", "rating": 3.9, "phone": "0522-262-1000",
        "departments": [("General OPD", "🩺", 4, 8.0), ("Vaccination", "💉", 2, 4.5)],
    },
    {
        "name": "Rainbow Children's Hospital", "city": "Hyderabad", "category": "hospital", "icon": "🏥",
        "address": "Banjara Hills",
        "specialty_tags": "Pediatrics,NICU,Vaccination", "rating": 4.6, "phone": "040-4455-6789",
        "departments": [("Pediatrics OPD", "👶", 3, 7.5), ("Vaccination", "💉", 1, 4.0)],
    },
    {
        "name": "Ruby Hall Clinic", "city": "Pune", "category": "hospital", "icon": "🏥",
        "address": "Sassoon Road",
        "specialty_tags": "Multi-specialty,Cardiology,Emergency", "rating": 4.4, "phone": "020-6645-5000",
        "departments": [("General OPD", "🩺", 3, 6.5), ("Cardiology", "❤️", 2, 12.0), ("Lab & Diagnostics", "🧪", 2, 4.5)],
    },
    {
        "name": "Aravind Eye Hospital", "city": "Madurai", "category": "hospital", "icon": "🏥",
        "address": "Anna Nagar",
        "specialty_tags": "Ophthalmology,Cataract,Free Camp", "rating": 4.8, "phone": "0452-435-6100",
        "departments": [("Eye OPD", "👁️", 4, 5.5), ("Optical Counter", "👓", 2, 4.0)],
    },
    {
        "name": "Kokilaben Dhirubhai Ambani Hospital", "city": "Mumbai", "category": "hospital", "icon": "🏥",
        "address": "Four Bungalows, Andheri West",
        "specialty_tags": "Multi-specialty,Neurology,Transplant", "rating": 4.7, "phone": "022-3099-9999",
        "departments": [("General OPD", "🩺", 4, 6.0), ("Neurology", "🧠", 2, 15.0), ("Emergency", "🚑", 3, 8.0)],
    },
    {
        "name": "Narayana Health City", "city": "Bengaluru", "category": "hospital", "icon": "🏥",
        "address": "Bommasandra, Hosur Road",
        "specialty_tags": "Cardiac,Affordable,Multi-specialty", "rating": 4.5, "phone": "080-7122-2222",
        "departments": [("Cardiac OPD", "❤️", 4, 9.0), ("General OPD", "🩺", 4, 6.0), ("Pharmacy", "💊", 3, 3.0)],
    },
    {
        "name": "CMC Vellore", "city": "Vellore", "category": "hospital", "icon": "🏥",
        "address": "Ida Scudder Road",
        "specialty_tags": "Multi-specialty,Teaching,Low-cost", "rating": 4.8, "phone": "0416-228-1000",
        "departments": [("General OPD", "🩺", 6, 7.5), ("Lab & Diagnostics", "🧪", 4, 4.0), ("Emergency", "🚑", 3, 8.0)],
    },
    {
        "name": "Max Super Speciality Hospital", "city": "New Delhi", "category": "hospital", "icon": "🏥",
        "address": "Saket",
        "specialty_tags": "Multi-specialty,Oncology,Orthopedics", "rating": 4.4, "phone": "011-2651-5050",
        "departments": [("General OPD", "🩺", 3, 6.5), ("Orthopedics", "🦴", 2, 12.0), ("Oncology", "🎗️", 2, 14.0)],
    },
    {
        "name": "KGMU Trauma Centre", "city": "Lucknow", "category": "hospital", "icon": "🏥",
        "address": "Shah Mina Road, Chowk",
        "specialty_tags": "Trauma,Emergency,Government", "rating": 4.0, "phone": "0522-225-7540",
        "departments": [("Emergency & Trauma", "🚑", 4, 10.0), ("General OPD", "🩺", 4, 8.0)],
    },
    {
        "name": "Jayadeva Heart Institute", "city": "Bengaluru", "category": "hospital", "icon": "🏥",
        "address": "Jayanagar 9th Block",
        "specialty_tags": "Cardiology,Government,Free Camp", "rating": 4.3, "phone": "080-2297-7226",
        "departments": [("Cardiology OPD", "❤️", 5, 8.5), ("ECG & Tests", "🧪", 3, 5.0)],
    },

    # ── Banks & finance ──────────────────────────────────────────────
    {
        "name": "State Bank of India", "city": "Mumbai", "category": "bank", "icon": "🏦",
        "address": "Nariman Point Main Branch",
        "specialty_tags": "Cash,Loans,Accounts", "rating": 4.0, "phone": "022-2202-1234",
        "departments": [("Cash Deposit & Withdrawal", "💵", 4, 4.5), ("Loans & Mortgage", "🏠", 2, 18.0), ("New Account / KYC", "📋", 2, 12.0)],
    },
    {
        "name": "HDFC Bank", "city": "Bengaluru", "category": "bank", "icon": "🏦",
        "address": "MG Road Branch",
        "specialty_tags": "Cash,Forex,Wealth", "rating": 4.3, "phone": "080-4020-8888",
        "departments": [("Teller Counter", "💵", 3, 4.0), ("Forex & Demat", "💱", 2, 10.0), ("Relationship Desk", "🤝", 2, 15.0)],
    },
    {
        "name": "ICICI Bank", "city": "New Delhi", "category": "bank", "icon": "🏦",
        "address": "Connaught Place",
        "specialty_tags": "Cash,Loans,Senior Desk", "rating": 4.1, "phone": "011-3366-7777",
        "departments": [("Teller Counter", "💵", 3, 4.5), ("Senior Citizen / Pension", "👵", 1, 8.0), ("Loans", "🏠", 2, 16.0)],
    },
    {
        "name": "Punjab National Bank", "city": "Lucknow", "category": "bank", "icon": "🏦",
        "address": "Hazratganj Branch",
        "specialty_tags": "Cash,Pension,Govt Schemes", "rating": 3.8, "phone": "0522-223-4455",
        "departments": [("Cash Counter", "💵", 3, 5.5), ("Pension & Govt Schemes", "📜", 2, 11.0)],
    },
    {
        "name": "Bank of Baroda", "city": "Pune", "category": "bank", "icon": "🏦",
        "address": "FC Road Branch",
        "specialty_tags": "Cash,Loans,Lockers", "rating": 3.9, "phone": "020-2553-4400",
        "departments": [("Cash Counter", "💵", 3, 5.0), ("Loans & Lockers", "🏠", 2, 14.0)],
    },
    {
        "name": "Axis Bank", "city": "Hyderabad", "category": "bank", "icon": "🏦",
        "address": "Jubilee Hills Branch",
        "specialty_tags": "Cash,Forex,Wealth", "rating": 4.2, "phone": "040-6717-8888",
        "departments": [("Teller Counter", "💵", 3, 4.5), ("Forex & Cards", "💱", 2, 9.0)],
    },
    {
        "name": "Canara Bank", "city": "Chennai", "category": "bank", "icon": "🏦",
        "address": "Anna Salai Branch",
        "specialty_tags": "Cash,Pension,Accounts", "rating": 3.7, "phone": "044-2852-1100",
        "departments": [("Cash Counter", "💵", 2, 6.0), ("Senior Citizen / Pension", "👵", 1, 8.5)],
    },

    # ── Restaurants & cafes ──────────────────────────────────────────
    {
        "name": "The Amber Bistro & Bar", "city": "Mumbai", "category": "restaurant", "icon": "🍽️",
        "address": "Juhu Tara Road",
        "specialty_tags": "Fine Dining,Bar,Rooftop", "rating": 4.6, "phone": "022-2661-8080",
        "departments": [("Table Waitlist", "🪑", 3, 22.0), ("Bar Counter", "🍹", 2, 12.0), ("Takeaway Pickup", "🥡", 2, 6.0)],
    },
    {
        "name": "Barbeque Nation", "city": "Bengaluru", "category": "restaurant", "icon": "🍽️",
        "address": "Indiranagar 100ft Road",
        "specialty_tags": "Buffet,Family,Weekend Rush", "rating": 4.4, "phone": "080-4123-9000",
        "departments": [("Table Waitlist", "🪑", 4, 28.0), ("Takeaway Pickup", "🥡", 2, 7.0)],
    },
    {
        "name": "Haldiram's", "city": "New Delhi", "category": "restaurant", "icon": "🍽️",
        "address": "Karol Bagh",
        "specialty_tags": "Quick Service,Sweets,Takeaway", "rating": 4.2, "phone": "011-2875-3333",
        "departments": [("Dine-in Seating", "🪑", 3, 14.0), ("Sweets Counter", "🍬", 3, 5.0), ("Takeaway Pickup", "🥡", 2, 4.5)],
    },
    {
        "name": "Blue Tokai Coffee", "city": "Pune", "category": "restaurant", "icon": "☕",
        "address": "Koregaon Park",
        "specialty_tags": "Cafe,Coffee,Work-friendly", "rating": 4.5, "phone": "020-4567-1122",
        "departments": [("Order Pickup", "☕", 2, 5.0), ("Table Waitlist", "🪑", 2, 15.0)],
    },
    {
        "name": "Mainland China", "city": "Hyderabad", "category": "restaurant", "icon": "🍽️",
        "address": "Road No. 1, Banjara Hills",
        "specialty_tags": "Fine Dining,Asian,Family", "rating": 4.3, "phone": "040-6678-4400",
        "departments": [("Table Waitlist", "🪑", 3, 24.0), ("Takeaway Pickup", "🥡", 2, 8.0)],
    },
    {
        "name": "Saravana Bhavan", "city": "Chennai", "category": "restaurant", "icon": "🍽️",
        "address": "K.K. Nagar",
        "specialty_tags": "South Indian,Quick Service,Family", "rating": 4.4, "phone": "044-2489-1122",
        "departments": [("Dine-in Seating", "🪑", 4, 12.0), ("Takeaway Counter", "🥡", 3, 5.0)],
    },

    # ── Colleges & universities ──────────────────────────────────────
    {
        "name": "State University Admissions", "city": "Pune", "category": "college", "icon": "🎓",
        "address": "Ganeshkhind Road",
        "specialty_tags": "Admissions,Exams,Hostel", "rating": 4.1, "phone": "020-2569-1234",
        "departments": [("Document Verification", "📄", 4, 9.0), ("Fee & Challan Desk", "🧾", 3, 6.5), ("Hostel Allotment", "🛏️", 2, 12.0)],
    },
    {
        "name": "Delhi University North Campus", "city": "New Delhi", "category": "college", "icon": "🎓",
        "address": "Chhatra Marg",
        "specialty_tags": "Admissions,Library,Registrar", "rating": 4.3, "phone": "011-2766-7777",
        "departments": [("Admissions Desk", "📄", 5, 8.5), ("Library Card & Access", "📚", 2, 4.0), ("Registrar Office", "🏛️", 2, 11.0)],
    },
    {
        "name": "IIT Bombay Student Services", "city": "Mumbai", "category": "college", "icon": "🎓",
        "address": "Powai Campus",
        "specialty_tags": "Registrar,Hostel,ID Cards", "rating": 4.7, "phone": "022-2572-2545",
        "departments": [("Student ID & Biometrics", "🪪", 2, 5.0), ("Registrar Office", "🏛️", 2, 10.0)],
    },
    {
        "name": "Lovely Professional University (LPU)", "city": "Jalandhar", "category": "college", "icon": "🎓",
        "address": "Phagwara, Grand Trunk Road",
        "specialty_tags": "Admissions,Hostel,Scholarship,Exams", "rating": 4.3, "phone": "01824-404-404",
        "departments": [
            ("Admissions & Counselling", "📄", 6, 9.5),
            ("Fee & Scholarship Desk", "🧾", 4, 7.0),
            ("Hostel Allotment", "🛏️", 3, 11.0),
            ("Student ID & Biometrics", "🪪", 2, 4.5),
        ],
    },
    {
        "name": "Chandigarh University", "city": "Mohali", "category": "college", "icon": "🎓",
        "address": "Gharuan, NH-95",
        "specialty_tags": "Admissions,Placements,Hostel", "rating": 4.2, "phone": "0160-311-1000",
        "departments": [("Admissions Desk", "📄", 4, 8.5), ("Placement Cell", "💼", 2, 12.0), ("Hostel Allotment", "🛏️", 2, 10.0)],
    },
    {
        "name": "VIT Vellore", "city": "Vellore", "category": "college", "icon": "🎓",
        "address": "Katpadi Road",
        "specialty_tags": "Admissions,Exams,Registrar", "rating": 4.4, "phone": "0416-224-3091",
        "departments": [("Admissions Desk", "📄", 4, 8.0), ("Exam Cell", "📝", 2, 9.0)],
    },
    {
        "name": "Amity University Noida", "city": "Noida", "category": "college", "icon": "🎓",
        "address": "Sector 125",
        "specialty_tags": "Admissions,Fee Desk,Library", "rating": 4.0, "phone": "0120-439-2000",
        "departments": [("Admissions Desk", "📄", 3, 8.5), ("Fee & Challan Desk", "🧾", 2, 6.0), ("Library Access", "📚", 2, 4.0)],
    },
    {
        "name": "Savitribai Phule Pune University", "city": "Pune", "category": "college", "icon": "🎓",
        "address": "Ganeshkhind",
        "specialty_tags": "Registrar,Transcripts,Exams", "rating": 4.1, "phone": "020-2560-1099",
        "departments": [("Transcripts & Degrees", "📜", 3, 13.0), ("Exam Cell", "📝", 2, 9.5)],
    },

    # ── Government offices ───────────────────────────────────────────
    {
        "name": "Passport Seva Kendra", "city": "Mumbai", "category": "govt", "icon": "🏛️",
        "address": "Lower Parel",
        "specialty_tags": "Passport,Verification,Appointments", "rating": 3.7, "phone": "1800-258-1800",
        "departments": [("Document Check (Counter A)", "📄", 5, 7.0), ("Biometrics (Counter B)", "🖐️", 4, 5.0), ("Granting Officer (Counter C)", "✅", 3, 6.0)],
    },
    {
        "name": "RTO Maharashtra", "city": "Pune", "category": "govt", "icon": "🏛️",
        "address": "Sangam Bridge Office",
        "specialty_tags": "Licence,Registration,Permits", "rating": 3.5, "phone": "020-2605-8888",
        "departments": [("Driving Licence", "🚗", 3, 9.0), ("Vehicle Registration", "📋", 3, 11.0), ("Learner Test", "📝", 2, 15.0)],
    },
    {
        "name": "Aadhaar Seva Kendra", "city": "Lucknow", "category": "govt", "icon": "🏛️",
        "address": "Gomti Nagar",
        "specialty_tags": "Aadhaar,Updates,Enrolment", "rating": 3.9, "phone": "1947",
        "departments": [("New Enrolment", "🆕", 3, 12.0), ("Update / Correction", "✏️", 4, 8.0)],
    },
    {
        "name": "Municipal Citizen Centre", "city": "Hyderabad", "category": "govt", "icon": "🏛️",
        "address": "Tank Bund Road",
        "specialty_tags": "Certificates,Tax,Grievances", "rating": 3.6, "phone": "040-2111-1111",
        "departments": [("Birth / Death Certificate", "📜", 2, 10.0), ("Property Tax", "🏠", 2, 8.5), ("Grievance Desk", "📢", 2, 12.0)],
    },
    {
        "name": "Bengaluru One Citizen Centre", "city": "Bengaluru", "category": "govt", "icon": "🏛️",
        "address": "Indiranagar",
        "specialty_tags": "Bill Payment,Certificates,Khata", "rating": 3.8, "phone": "080-6827-6827",
        "departments": [("Bill Payments", "🧾", 4, 5.0), ("Khata & Property", "🏠", 2, 14.0)],
    },
    {
        "name": "Regional Transport Office", "city": "New Delhi", "category": "govt", "icon": "🏛️",
        "address": "Sarai Kale Khan",
        "specialty_tags": "Licence,Registration,Fitness", "rating": 3.4, "phone": "011-2435-8888",
        "departments": [("Driving Licence", "🚗", 4, 9.5), ("Vehicle Registration", "📋", 3, 11.5)],
    },

    # ── Salons & spas ────────────────────────────────────────────────
    {
        "name": "Glamour Cuts & Wellness Spa", "city": "Mumbai", "category": "salon", "icon": "✂️",
        "address": "Andheri West",
        "specialty_tags": "Hair,Spa,Bridal", "rating": 4.6, "phone": "022-2634-7788",
        "departments": [("Hair & Styling", "💇", 4, 35.0), ("Spa & Massage", "💆", 2, 50.0), ("Beard Grooming", "🧔", 2, 20.0)],
    },
    {
        "name": "Looks Salon", "city": "New Delhi", "category": "salon", "icon": "✂️",
        "address": "Saket Select City",
        "specialty_tags": "Hair,Colour,Bridal", "rating": 4.4, "phone": "011-4166-9900",
        "departments": [("Hair & Styling", "💇", 5, 32.0), ("Colour & Treatment", "🎨", 2, 55.0)],
    },
    {
        "name": "Green Trends Salon", "city": "Chennai", "category": "salon", "icon": "✂️",
        "address": "T Nagar",
        "specialty_tags": "Hair,Family,Affordable", "rating": 4.2, "phone": "044-4285-1200",
        "departments": [("Hair & Styling", "💇", 3, 28.0), ("Skin & Facial", "✨", 2, 40.0)],
    },
    {
        "name": "Naturals Salon & Spa", "city": "Pune", "category": "salon", "icon": "✂️",
        "address": "Kalyani Nagar",
        "specialty_tags": "Hair,Spa,Bridal", "rating": 4.3, "phone": "020-2665-8899",
        "departments": [("Hair & Styling", "💇", 3, 30.0), ("Spa & Massage", "💆", 2, 45.0)],
    },
    {
        "name": "Truefitt & Hill Barbershop", "city": "Bengaluru", "category": "salon", "icon": "✂️",
        "address": "Koramangala",
        "specialty_tags": "Men's Grooming,Beard,Premium", "rating": 4.7, "phone": "080-4123-7788",
        "departments": [("Haircut & Beard", "🧔", 3, 25.0)],
    },

    # ── Service centres ──────────────────────────────────────────────
    {
        "name": "Maruti Suzuki Service", "city": "Bengaluru", "category": "service", "icon": "🔧",
        "address": "Whitefield Main Road",
        "specialty_tags": "Car Service,Warranty,Pickup", "rating": 4.1, "phone": "080-4900-2200",
        "departments": [("Service Booking", "🔧", 3, 14.0), ("Vehicle Pickup", "🔑", 2, 8.0), ("Insurance & Claims", "📑", 1, 20.0)],
    },
    {
        "name": "Hyundai Service Centre", "city": "Hyderabad", "category": "service", "icon": "🔧",
        "address": "Kukatpally",
        "specialty_tags": "Car Service,Body Shop", "rating": 4.0, "phone": "040-4455-9090",
        "departments": [("Service Booking", "🔧", 3, 15.0), ("Body Shop Estimate", "🚙", 2, 18.0)],
    },
    {
        "name": "Apple Authorised Service", "city": "Mumbai", "category": "service", "icon": "📱",
        "address": "Lower Parel, Phoenix Mills",
        "specialty_tags": "Mobile Repair,Diagnostics,Warranty", "rating": 4.5, "phone": "022-6789-3400",
        "departments": [("Device Drop-off", "📱", 3, 12.0), ("Diagnostics & Pickup", "🔍", 2, 9.0)],
    },
    {
        "name": "Croma Appliance Service", "city": "Pune", "category": "service", "icon": "🔧",
        "address": "Aundh",
        "specialty_tags": "Appliance Repair,Warranty", "rating": 3.9, "phone": "020-6789-1200",
        "departments": [("Repair Drop-off", "🛠️", 2, 13.0), ("Collection Counter", "📦", 2, 7.0)],
    },

    # ── Retail & food courts ─────────────────────────────────────────
    {
        "name": "Metro Central Mall Food Court", "city": "Bengaluru", "category": "retail", "icon": "🛒",
        "address": "Level 3, Metro Central Mall",
        "specialty_tags": "Food Court,Virtual Buzzer,Family", "rating": 4.3, "phone": "080-4567-8900",
        "departments": [("Biryani Express", "🍛", 3, 8.0), ("Wok & Noodles", "🍜", 2, 7.0), ("Dessert Counter", "🍰", 2, 5.0)],
    },
    {
        "name": "Big Bazaar Billing", "city": "Lucknow", "category": "retail", "icon": "🛒",
        "address": "Riverside Mall",
        "specialty_tags": "Billing,Groceries,Weekend Rush", "rating": 3.8, "phone": "0522-400-5566",
        "departments": [("Express Billing (≤10 items)", "⚡", 3, 3.0), ("Regular Billing", "🧾", 5, 7.5)],
    },
    {
        "name": "Zudio Trial Rooms", "city": "Chennai", "category": "retail", "icon": "🛒",
        "address": "Phoenix Marketcity",
        "specialty_tags": "Fashion,Trial Rooms,Billing", "rating": 4.1, "phone": "044-6677-2200",
        "departments": [("Trial Rooms", "👗", 4, 9.0), ("Billing Counter", "🧾", 3, 5.5)],
    },
]


def _connect():
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


_conn = None


def get_conn():
    global _conn
    if _conn is None:
        _conn = _connect()
    return _conn


# One SQLite connection is shared by FastAPI's worker threads. Using it from
# several threads at once corrupts statement state ("bad parameter or other
# API misuse" under a page that fires a dozen requests in parallel), so every
# cursor() holds this re-entrant lock for the whole unit of work.
_db_lock = threading.RLock()


@contextmanager
def cursor():
    with _db_lock:
        conn = get_conn()
        cur = conn.cursor()
        try:
            yield cur
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            cur.close()


def _generate_day_events(cur, department_id, avg_service_min, day, last_hour, rng):
    """Insert one day's worth of plausible join/serve events, from 8am up
    to (but not including) `last_hour`. Shared by the initial 14-day
    backfill and the daily top-up, so both produce the same traffic shape:
    a morning rush (9-12), a lunch lull, and an evening rush (17-19),
    lighter on weekends.
    """
    weekday = day.weekday()
    weekend = weekday >= 5
    for hour in range(8, min(20, last_hour)):
        if 9 <= hour < 12:
            load = 6 if not weekend else 4
        elif 17 <= hour < 19:
            load = 5 if not weekend else 3
        elif 12 <= hour < 14:
            load = 2
        else:
            load = 3
        count = max(0, int(rng.gauss(load, 1.2)))
        for _ in range(count):
            minute = rng.randint(0, 59)
            ts = day.replace(hour=hour, minute=minute, second=0, microsecond=0)
            service_time = max(1.5, rng.gauss(avg_service_min, avg_service_min * 0.25))
            cur.execute(
                "INSERT INTO queue_events (department_id, event_type, event_time, hour_of_day, weekday, service_minutes) VALUES (?,?,?,?,?,?)",
                (department_id, "join", ts.isoformat(), hour, weekday, None),
            )
            cur.execute(
                "INSERT INTO queue_events (department_id, event_type, event_time, hour_of_day, weekday, service_minutes) VALUES (?,?,?,?,?,?)",
                (department_id, "serve", ts.isoformat(), hour, weekday, round(service_time, 2)),
            )


def _backfill_history(cur, department_id, avg_service_min, days=14):
    """Generate `days` of past history plus a partial "today" slice (up to
    the current hour), so peak-hour prediction and wait-time forecasting
    have real data to compute from on first run, instead of being
    hardcoded.
    """
    now = datetime.datetime.now()
    rng = random.Random(department_id * 7919)
    for day_offset in range(days, -1, -1):
        day = now - datetime.timedelta(days=day_offset)
        last_hour = now.hour if day_offset == 0 else 20
        _generate_day_events(cur, department_id, avg_service_min, day, last_hour, rng)


def _top_up_today(cur):
    """Runs on every startup (not just first seed): if a department's most
    recent event predates today, today has no data yet - e.g. the demo
    laptop was left running overnight, or the last reseed happened just
    before midnight. Analytics/"tokens today" would silently read zero
    otherwise, which looks like the app is broken rather than just quiet.
    Backfills today's slice up to the current hour; leaves history alone.
    """
    now = datetime.datetime.now()
    today_str = now.date().isoformat()
    cur.execute("SELECT id, avg_service_min FROM departments")
    for dept in cur.fetchall():
        cur.execute(
            "SELECT MAX(event_time) m FROM queue_events WHERE department_id=? AND event_type='join'",
            (dept["id"],),
        )
        latest = cur.fetchone()["m"]
        if latest and latest >= today_str:
            continue  # already has at least one event from today
        rng = random.Random(dept["id"] * 7919 + now.toordinal())
        _generate_day_events(cur, dept["id"], dept["avg_service_min"], now, now.hour, rng)


def _drop_all(conn):
    for table in ("chat_messages", "queue_events", "tokens", "departments", "hospitals"):
        conn.execute(f"DROP TABLE IF EXISTS {table}")
    conn.commit()


def init_db(force_reseed=False):
    conn = get_conn()
    stored_version = conn.execute("PRAGMA user_version").fetchone()[0]
    if force_reseed or (stored_version and stored_version != SCHEMA_VERSION):
        # An older demo database is on disk — rebuild rather than fail on a
        # column that doesn't exist yet.
        _drop_all(conn)

    conn.executescript(SCHEMA)
    # Additive migration: keep an existing demo database instead of wiping it.
    cols = {r[1] for r in conn.execute("PRAGMA table_info(tokens)")}
    if "alert_stage" not in cols:
        conn.execute("ALTER TABLE tokens ADD COLUMN alert_stage INTEGER NOT NULL DEFAULT 0")
    if "priority_claimed" not in cols:
        conn.execute("ALTER TABLE tokens ADD COLUMN priority_claimed TEXT")
    if "priority_verified" not in cols:
        conn.execute("ALTER TABLE tokens ADD COLUMN priority_verified INTEGER NOT NULL DEFAULT 0")
    conn.execute(f"PRAGMA user_version = {SCHEMA_VERSION}")
    conn.commit()

    with cursor() as cur:
        cur.execute("SELECT COUNT(*) AS c FROM hospitals")
        has_data = cur.fetchone()["c"] > 0

    if has_data:
        # Existing venues, but this may be a fresh process start on a new
        # calendar day (or after a long-idle demo laptop) - make sure
        # "today" isn't empty even though history and live queues are.
        with cursor() as cur:
            _top_up_today(cur)
        return

    with cursor() as cur:
        for h in VENUE_SEED:
            cur.execute(
                "INSERT INTO hospitals (name, city, address, category, icon, specialty_tags, rating, phone) VALUES (?,?,?,?,?,?,?,?)",
                (h["name"], h["city"], h["address"], h["category"], h["icon"],
                 h["specialty_tags"], h["rating"], h["phone"]),
            )
            hospital_id = cur.lastrowid
            for name, icon, counters, avg_service in h["departments"]:
                cur.execute(
                    "INSERT INTO departments (hospital_id, name, icon, counters, avg_service_min) VALUES (?,?,?,?,?)",
                    (hospital_id, name, icon, counters, avg_service),
                )
                department_id = cur.lastrowid
                _backfill_history(cur, department_id, avg_service)

    # seed a handful of currently-waiting demo tokens so the app feels alive
    with cursor() as cur:
        cur.execute(
            """SELECT d.id, d.avg_service_min, h.category
               FROM departments d JOIN hospitals h ON h.id = d.hospital_id"""
        )
        depts = cur.fetchall()
        for dept in depts:
            waiting = random.Random(dept["id"]).randint(2, 9)
            noun = WAITER_NOUN.get(dept["category"], "Guest")
            base = datetime.datetime.now()
            for i in range(waiting):
                joined = base - datetime.timedelta(minutes=(waiting - i) * random.uniform(1.5, 4))
                category = random.Random(dept["id"] * 31 + i).choices(
                    ["normal", "elderly", "pregnant", "disabled"], weights=[70, 18, 8, 4]
                )[0]
                cur.execute(
                    """INSERT INTO tokens (token_number, department_id, patient_name, phone, priority_category, status, joined_at, last_seen_at)
                       VALUES (?,?,?,?,?,?,?,?)""",
                    (
                        40 + i,
                        dept["id"],
                        f"{noun} {i+1}",
                        "9800000000",
                        category,
                        "waiting",
                        joined.isoformat(),
                        # Seen just now: seeded people are watching their phones,
                        # so nobody is flagged a no-show the moment you open the app.
                        base.isoformat(),
                    ),
                )
