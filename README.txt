================================================================
  GROCERY ASSOCIATION RULE MINING SYSTEM
  README & SETUP GUIDE
================================================================

FOLDER STRUCTURE
----------------
project_folder/
│
├── frontend/
│   ├── html/
│   │   └── index.html          ← Open this in your browser
│   │
│   ├── css/
│   │   └── style.css           ← Dashboard styles
│   │
│   ├── js/
│   │   └── script.js           ← Frontend logic (mirrors Python)
│   │
│   └── assets/                 ← Place any images/icons here
│
├── data/
│   └── Grocery_Itemset(Sheet1).csv   ← Your dataset goes here
│
├── main.py                     ← YOUR ORIGINAL PYTHON CODE (unchanged)
└── README.txt                  ← This file


================================================================
HOW TO OPEN THE FRONTEND
================================================================

OPTION A — Direct Open (simplest, for classroom)
-------------------------------------------------
1. Double-click: frontend/html/index.html
2. It opens in your default browser.
3. The page works fully offline — no server needed.


OPTION B — Local Server (recommended for best experience)
---------------------------------------------------------
If you have Python installed:

  cd project_folder
  python -m http.server 8080

Then open:  http://localhost:8080/frontend/html/index.html


================================================================
HOW TO USE THE DASHBOARD
================================================================

STEP 1: Upload CSV
  - Open index.html in your browser
  - Drag & drop your "Grocery_Itemset(Sheet1).csv" into the
    upload box, OR click it to browse for the file

STEP 2: Click Action Buttons
  After uploading, all buttons unlock. Click any button in
  the "Pipeline Actions" section or the sidebar to:

  ● View Raw Data         → Shows original CSV contents
  ● Clean Data            → After dedup + lowercase + strip
  ● View Transactions     → Each row as a list of items
  ● View All Items        → All unique items as chips
  ● View Frequency Table  → Item + Frequency + Support %
  ● View Frequent Items   → Items with Support ≥ 20%
  ● View Pair Itemsets    → All item pairs + support
  ● Generate Rules        → Full association rules table
  ● Frequency Chart       → Bar chart: item frequencies
  ● Pair Freq. Chart      → Bar chart: top-20 pair freqs

STEP 3: Charts appear at the bottom of the page.


================================================================
CSV FORMAT REQUIREMENT
================================================================

Your CSV must have at least an "Items" column, like:

  TransactionID,Items
  1,milk,bread,butter
  2,milk,eggs
  3,bread,butter,cheese
  ...

Each row = one transaction.
Items are comma-separated within the Items column.


================================================================
ABOUT THE PYTHON CODE (main.py)
================================================================

The Python code in main.py is COMPLETELY UNCHANGED.
No functions, no classes, no extra imports were added.
It remains exactly as the student wrote it.

To run it from terminal:
  1. Place "Grocery_Itemset(Sheet1).csv" in the same folder
     as main.py
  2. Run:  python main.py

The FRONTEND replicates the same exact logic in JavaScript
so it works in the browser without needing Python to run.


================================================================
TECHNOLOGY STACK
================================================================

Backend:   Python 3 + Pandas ONLY (main.py)
Frontend:  HTML5 + CSS3 + Vanilla JavaScript
Chart:     Chart.js 4.4 (loaded from CDN, no install needed)
Fonts:     Space Mono + DM Sans (Google Fonts, needs internet)

No Flask. No Django. No Streamlit. No NumPy. No OS module.


================================================================
TROUBLESHOOTING
================================================================

"Buttons are disabled after upload"
  → Make sure your CSV has an "Items" column (case-sensitive)

"Charts don't show"
  → Chart.js loads from CDN — needs an internet connection.
     Or open via a local server (Option B above).

"Fonts look plain"
  → Google Fonts requires internet. Works fine in class if
     connected to WiFi. Font fallbacks apply offline.

"CSV not loading"
  → File must end in .csv
  → Must have at least 2 rows (header + 1 data row)
  → Items column must exist


================================================================
  Built for classroom presentation · Pandas-only backend
================================================================
