import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import { useT } from '@/i18n';
import { radii, useThemedStyles, type RoleTheme } from '@/theme';

export interface MapPin {
  id: string;
  number: number;
  latitude: number;
  longitude: number;
  selected: boolean;
}

interface PharmacyMapProps {
  user: { latitude: number; longitude: number } | null;
  pins: MapPin[];
  accent: string;
  onTogglePin: (id: string) => void;
  height?: number;
}

function buildHtml(accent: string): string {
  return `<!doctype html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<style>
  html, body, #map { margin: 0; height: 100%; background: #E3E6E1; font-family: sans-serif; }
  .pin { width: 30px; height: 30px; border-radius: 15px; background: #fff; color: ${accent};
    border: 2px solid ${accent}; display: flex; align-items: center; justify-content: center;
    font-weight: 700; font-size: 13px; box-shadow: 0 1px 4px rgba(0,0,0,0.3); }
  .pin.sel { background: ${accent}; color: #fff; }
  .me { width: 16px; height: 16px; border-radius: 8px; background: #2563EB;
    border: 3px solid #fff; box-shadow: 0 0 0 6px rgba(37,99,235,0.2); }
</style>
</head>
<body>
<div id="map"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
  var map = L.map('map', { zoomControl: false });
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap'
  }).addTo(map);
  map.setView([30.3753, 69.3451], 5);
  var markers = {};
  var me = null;
  var fitted = false;

  function send(msg) {
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(msg));
  }
  function pinIcon(n, sel) {
    return L.divIcon({ className: '', html: '<div class="pin' + (sel ? ' sel' : '') + '">' + n + '</div>',
      iconSize: [30, 30], iconAnchor: [15, 15] });
  }

  window.updateMap = function (data) {
    var points = [];
    if (data.user) {
      var ll = [data.user.latitude, data.user.longitude];
      if (!me) me = L.marker(ll, { icon: L.divIcon({ className: '', html: '<div class="me"></div>', iconSize: [16, 16], iconAnchor: [8, 8] }), interactive: false }).addTo(map);
      else me.setLatLng(ll);
      points.push(ll);
    }
    var seen = {};
    data.pins.forEach(function (p) {
      seen[p.id] = true;
      var ll = [p.latitude, p.longitude];
      points.push(ll);
      if (markers[p.id]) {
        markers[p.id].setLatLng(ll).setIcon(pinIcon(p.number, p.selected));
      } else {
        markers[p.id] = L.marker(ll, { icon: pinIcon(p.number, p.selected) }).addTo(map)
          .on('click', function () { send({ type: 'toggle', id: p.id }); });
      }
    });
    Object.keys(markers).forEach(function (id) {
      if (!seen[id]) { map.removeLayer(markers[id]); delete markers[id]; }
    });
    if (!fitted && points.length > 0) {
      if (points.length === 1) map.setView(points[0], 15);
      else map.fitBounds(points, { padding: [36, 36], maxZoom: 15 });
      fitted = true;
    }
  };
  send({ type: 'ready' });
</script>
</body>
</html>`;
}

export function PharmacyMap({ user, pins, accent, onTogglePin, height = 220 }: PharmacyMapProps) {
  // The package types default the extra-props parameter to `undefined`, which collapses to never.
  const styles = useThemedStyles(makeStyles);
  const t = useT();
  const webview = useRef<WebView<object>>(null);
  const [ready, setReady] = useState(false);
  const [html] = useState(() => buildHtml(accent));

  useEffect(() => {
    if (!ready) return;
    const payload = JSON.stringify({ user, pins });
    webview.current?.injectJavaScript(`window.updateMap && window.updateMap(${payload}); true;`);
  }, [ready, user, pins]);

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const message = JSON.parse(event.nativeEvent.data) as { type: string; id?: string };
      if (message.type === 'ready') setReady(true);
      if (message.type === 'toggle' && message.id) onTogglePin(message.id);
    } catch {
      // Ignore anything that isn't one of our messages.
    }
  };

  return (
    <View style={[styles.wrap, { height }]} accessibilityLabel={t('choose.map')}>
      <WebView<object>
        ref={webview}
        source={{ html }}
        originWhitelist={['*']}
        onMessage={handleMessage}
        javaScriptEnabled
        scrollEnabled={false}
        style={styles.webview}
      />
    </View>
  );
}

const makeStyles = ({ colors }: RoleTheme) =>
  StyleSheet.create({
    wrap: {
      borderRadius: radii.card,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.border,
    },
    webview: { flex: 1, backgroundColor: colors.border },
  });
