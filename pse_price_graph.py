#!/usr/bin/env python3
import requests
import json
import matplotlib.pyplot as plt
import pandas as pd
from datetime import datetime
import urllib.parse

# API endpoint
url = "https://api.raporty.pse.pl/api/rce-pln?$first=96&$orderby=dtime%20desc&$after=W3siRW50aXR5TmFtZSI6InJjZS1wbG4iLCJGaWVsZE5hbWUiOiJkdGltZSIsIkZpZWxkVmFsdWUiOiIyMDI2LTExLTMwIDAwOjE1OjAwIiwiRGlyZWN0aW9uIjoxfSx7IkVudGl0eU5hbWUiOiJyY2UtcGxuIiwiRmllbGROYW1lIjoiZHRpbWVfdXRjIiwiRmllbGRWYWx1ZSI6IjIwMjYtMTEtMjkgMjM6MTU6MDAiLCJEaXJlY3Rpb24iOjB9XQ=="

print("Fetching electricity price data from PSE API...")
response = requests.get(url)
data = response.json()

# Extract data
prices = []
times = []

for item in reversed(data['value']):  # Reverse to get chronological order
    times.append(item['dtime'])
    prices.append(item['rce_pln'])

# Create DataFrame
df = pd.DataFrame({
    'Time': pd.to_datetime(times),
    'Price (PLN/MWh)': prices
})

print(f"Data points collected: {len(df)}")
print(f"Date range: {df['Time'].min()} to {df['Time'].max()}")
print(f"Price range: {df['Price (PLN/MWh)'].min():.2f} - {df['Price (PLN/MWh)'].max():.2f} PLN/MWh")
print(f"Average price: {df['Price (PLN/MWh)'].mean():.2f} PLN/MWh")

# Create visualization
fig, ax = plt.subplots(figsize=(14, 7))

# Plot the data
ax.plot(df['Time'], df['Price (PLN/MWh)'], linewidth=2, color='#2E86AB', marker='o', markersize=4, label='Price')

# Add a gradient fill under the curve
ax.fill_between(df['Time'], df['Price (PLN/MWh)'], alpha=0.3, color='#2E86AB')

# Formatting
ax.set_xlabel('Time (Local CET)', fontsize=12, fontweight='bold')
ax.set_ylabel('Price (PLN/MWh)', fontsize=12, fontweight='bold')
ax.set_title('Polish Electricity Market Prices (RCE) - 15 Minute Intervals', fontsize=14, fontweight='bold')
ax.grid(True, alpha=0.3, linestyle='--')
ax.legend(fontsize=11)

# Format x-axis to show time nicely
fig.autofmt_xdate(rotation=45, ha='right')

# Add min/max annotations
min_idx = df['Price (PLN/MWh)'].idxmin()
max_idx = df['Price (PLN/MWh)'].idxmax()

ax.annotate(f"Min: {df['Price (PLN/MWh)'][min_idx]:.2f}", 
            xy=(df['Time'][min_idx], df['Price (PLN/MWh)'][min_idx]),
            xytext=(10, -30), textcoords='offset points',
            bbox=dict(boxstyle='round,pad=0.5', fc='yellow', alpha=0.7),
            arrowprops=dict(arrowstyle='->', connectionstyle='arc3,rad=0'))

ax.annotate(f"Max: {df['Price (PLN/MWh)'][max_idx]:.2f}", 
            xy=(df['Time'][max_idx], df['Price (PLN/MWh)'][max_idx]),
            xytext=(10, 20), textcoords='offset points',
            bbox=dict(boxstyle='round,pad=0.5', fc='lightgreen', alpha=0.7),
            arrowprops=dict(arrowstyle='->', connectionstyle='arc3,rad=0'))

plt.tight_layout()

# Save the figure
output_file = '/workspaces/codespaces-blank/pse_electricity_prices.png'
plt.savefig(output_file, dpi=300, bbox_inches='tight')
print(f"\nGraph saved to: {output_file}")

# Also save as HTML interactive version
try:
    import plotly.graph_objects as go
    
    fig_plotly = go.Figure()
    fig_plotly.add_trace(go.Scatter(
        x=df['Time'],
        y=df['Price (PLN/MWh)'],
        mode='lines+markers',
        name='Price (PLN/MWh)',
        line=dict(color='#2E86AB', width=2),
        marker=dict(size=5),
        fill='tozeroy',
        fillcolor='rgba(46, 134, 171, 0.3)'
    ))
    
    fig_plotly.update_layout(
        title='Polish Electricity Market Prices (RCE) - 15 Minute Intervals',
        xaxis_title='Time (Local CET)',
        yaxis_title='Price (PLN/MWh)',
        hovermode='x unified',
        template='plotly_white',
        height=600,
        width=1200
    )
    
    html_file = '/workspaces/codespaces-blank/pse_electricity_prices.html'
    fig_plotly.write_html(html_file)
    print(f"Interactive graph saved to: {html_file}")
except ImportError:
    print("Plotly not installed, skipping interactive version")

# Print data summary
print("\n" + "="*60)
print("DATA SUMMARY (First 10 entries):")
print("="*60)
print(df.head(10).to_string(index=False))
print("...")
print(df.tail(5).to_string(index=False))
