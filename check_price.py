#!/usr/bin/env python3
import requests
import json
from datetime import datetime

API_URL = "https://api.raporty.pse.pl/api/rce-pln?$first=192&$orderby=dtime%20desc&$after=W3siRW50aXR5TmFtZSI6InJjZS1wbG4iLCJGaWVsZE5hbWUiOiJkdGltZSIsIkZpZWxkVmFsdWUiOiIyMDI2LTExLTI3IDAwOjE1OjAwIiwiRGlyZWN0aW9uIjoxfSx7IkVudGl0eU5hbWUiOiJyY2UtcGxuIiwiRmllbGROYW1lIjoiZHRpbWVfdXRjIiwiRmllbGRWYWx1ZSI6IjIwMjYtMTEtMjYgMjM6MTU6MDAiLCJEaXJlY3Rpb24iOjB9XQ=="

try:
    response = requests.get(API_URL, timeout=10)
    data = response.json()
    
    # Filter for 2026-12-05
    target_date = "2026-12-05"
    matching_prices = [item for item in data['value'] if item['dtime'].startswith(target_date)]
    
    print(f"🔍 Data voor 05-12-2026:")
    print(f"━" * 80)
    
    if matching_prices:
        print(f"Total entries: {len(matching_prices)}\n")
        
        # Sort by time
        matching_prices.sort(key=lambda x: x['dtime'])
        
        for item in matching_prices[:10]:
            print(f"Tijd: {item['dtime']}")
            print(f"Periode: {item['period']}")
            print(f"Prijs: {item['rce_pln']:.2f} PLN/MWh")
            print()
        
        if len(matching_prices) > 10:
            print(f"... en nog {len(matching_prices) - 10} meer entries")
            
        # Show stats
        prices = [item['rce_pln'] for item in matching_prices]
        print(f"\n📊 Statistieken voor 05-12-2026:")
        print(f"Min prijs: {min(prices):.2f} PLN/MWh")
        print(f"Max prijs: {max(prices):.2f} PLN/MWh")
        print(f"Gemiddelde: {sum(prices)/len(prices):.2f} PLN/MWh")
        print(f"Volatiliteit: {max(prices) - min(prices):.2f} PLN/MWh")
    else:
        print(f"❌ Geen data gevonden voor 05-12-2026")
        print(f"\nBeschikbare data:")
        dates = {}
        for item in data['value']:
            date = item['dtime'][:10]
            if date not in dates:
                dates[date] = 0
            dates[date] += 1
        
        for date in sorted(dates.keys()):
            print(f"  {date}: {dates[date]} entries")
            
except Exception as e:
    print(f"Error: {e}")
