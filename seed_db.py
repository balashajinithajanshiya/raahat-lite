import boto3

db = boto3.resource(
    "dynamodb",
    endpoint_url="http://localhost:8000",
    region_name="ap-south-1",
    aws_access_key_id="dummy",
    aws_secret_access_key="dummy",
)

client = db.meta.client
existing = client.list_tables()["TableNames"]
if "Incidents" not in existing:
    db.create_table(
        TableName="Incidents",
        KeySchema=[{"AttributeName": "reportId", "KeyType": "HASH"}],
        AttributeDefinitions=[{"AttributeName": "reportId", "AttributeType": "S"}],
        BillingMode="PAY_PER_REQUEST",
    ).wait_until_exists()
    print("Created Incidents table.")
else:
    print("Incidents table already exists.")

table = db.Table("Incidents")
samples = [
    {
        "reportId": "rpt_seed_001",
        "location": "North Sector Bus Stand Gate 3",
        "peopleCount": 4,
        "hasVulnerable": True,
        "urgency": "CRITICAL",
        "urgencyScore": 95,
        "reason": "2 small children exposed with no blankets in freezing wind.",
        "status": "OPEN",
        "volunteerId": "",
        "createdAt": "2026-12-19T12:00:00+05:30",
    },
    {
        "reportId": "rpt_seed_002",
        "location": "Greenhill Auto Stand",
        "peopleCount": 1,
        "hasVulnerable": False,
        "urgency": "LOW",
        "urgencyScore": 25,
        "reason": "1 adult sheltered with blanket and sweater; non-urgent request.",
        "status": "OPEN",
        "volunteerId": "",
        "createdAt": "2026-12-19T12:10:00+05:30",
    },
]

for item in samples:
    table.put_item(Item=item)
print(f"Seeded {len(samples)} fictional sample incidents.")