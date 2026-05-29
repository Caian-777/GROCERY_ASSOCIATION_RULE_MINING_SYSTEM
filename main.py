import pandas as pd

print("RAW DATA")
df = pd.read_csv("Grocery_Itemset(Sheet1).csv")
print(df)

print("CLEANED DATA")
df = df.drop_duplicates()
df = df.dropna()
df["Items"] = df["Items"].str.lower()
df["Items"] = df["Items"].str.replace(" ", "")
print(df)

print("TRANSACTIONS")
df["Items"] = df["Items"].str.replace(" ", "")
transactions = df["Items"].str.split(",")
print(transactions)

print("ALL ITEMS")
all_items = []

for transaction in transactions:
    for item in transaction:
        if item not in all_items:
            all_items.append(item)

print(all_items)

print("FREQUENCY")
item_count = {}

for item in all_items:
    count = 0

    for transaction in transactions:
        if item in transaction:
            count += 1

    item_count[item] = count

frequency_table = pd.DataFrame(
    item_count.items(),
    columns=["Item", "Frequency"]
)

total_transactions = len(transactions)

frequency_table["Support"] = (
    frequency_table["Frequency"] /
    total_transactions
)

print(frequency_table)

print("MINIMUM SUPP0RT")
min_support = 0.20
frequent_items = frequency_table[
    frequency_table["Support"] >= min_support
]

print(frequent_items)

print("PAIR ITEMSET")
pair_counts = {}

for transaction in transactions:
    for i in range(len(transaction)):
        for j in range(i + 1, len(transaction)):

            pair = tuple(sorted([
                transaction[i],
                transaction[j]
            ]))

            if pair in pair_counts:
                pair_counts[pair] += 1
            else:
                pair_counts[pair] = 1

pair_table = pd.DataFrame(
    pair_counts.items(),
    columns=["Pair", "Frequency"]
)

pair_table[["Item_A", "Item_B"]] = pd.DataFrame(
    pair_table["Pair"].tolist(),
    index=pair_table.index
)

pair_table = pair_table.drop("Pair", axis=1)

pair_table["Support"] = (
    pair_table["Frequency"] /
    total_transactions
)

print(pair_table)

print("GENERATING ASSOCIATIONS")
rules = []

for index, row in pair_table.iterrows():

    item_a = row["Item_A"]
    item_b = row["Item_B"]

    pair_frequency = row["Frequency"]

    support_a = item_count[item_a]
    support_b = item_count[item_b]

    confidence_a_b = pair_frequency / support_a
    confidence_b_a = pair_frequency / support_b

    rules.append([
        item_a,
        item_b,
        confidence_a_b
    ])

    rules.append([
        item_b,
        item_a,
        confidence_b_a
    ])

rules_df = pd.DataFrame(
    rules,
    columns=[
        "If Customer Buys",
        "They Also Buy",
        "Confidence"
    ]
)
print(rules_df)

print("FREQUENCY BAR CHART")
frequency_table.plot.bar(
    x="Item",
    y="Frequency",
    title="Item Frequency"
)

print("PAIR FREQUENCY BAR CHART")
pair_table.plot.bar(
    x="Item_A",
    y="Frequency",
    title="Pair Frequency"
)
