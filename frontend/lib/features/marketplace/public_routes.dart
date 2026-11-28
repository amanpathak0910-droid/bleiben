import 'package:flutter/material.dart';

import '../../core/network/api_client.dart';
import '../booking/public_booking_screen.dart';
import 'stays_screen.dart';

/// The property slug when the URL is a guest booking page, else null.
String? bookingSlug(Uri uri) {
  final m = RegExp(r'^/p/([A-Za-z0-9_-]+)').firstMatch(uri.path) ?? RegExp(r'^/?p/([A-Za-z0-9_-]+)').firstMatch(uri.fragment);
  return m?.group(1);
}

/// Optional dates on a booking link: ?checkin=YYYY-MM-DD&checkout=YYYY-MM-DD
/// (in the query or after the #).
DateTimeRange? bookingDates(Uri uri) {
  final frag = uri.fragment.contains('?') ? Uri.splitQueryString(uri.fragment.split('?').last) : const <String, String>{};
  final q = {...frag, ...uri.queryParameters};
  final a = DateTime.tryParse(q['checkin'] ?? '');
  final b = DateTime.tryParse(q['checkout'] ?? '');
  final today = DateTime.now();
  if (a == null || b == null || !b.isAfter(a) || a.isBefore(DateTime(today.year, today.month, today.day))) return null;
  return DateTimeRange(start: a, end: b);
}

/// Public guest pages: `/stays` (marketplace) and `/p/<slug>` (a stay).
/// Null for any other route.
Route<void>? publicRoute(String name, ApiClient api) {
  final uri = Uri.parse(name.isEmpty ? '/' : name);
  if (uri.path == '/stays' || uri.path == '/stays/') {
    return MaterialPageRoute<void>(
      settings: RouteSettings(name: name),
      builder: (_) => StaysScreen(api: api, initialQuery: uri.queryParameters),
    );
  }
  final slug = bookingSlug(uri);
  if (slug != null) {
    return MaterialPageRoute<void>(
      settings: RouteSettings(name: name),
      builder: (_) => PublicBookingScreen(
        api: api,
        slug: slug,
        initialRange: bookingDates(uri),
        initialGuests: const ['adults', 'children', 'infants', 'pets'].any(uri.queryParameters.containsKey) ? GuestCount.fromQuery(uri.queryParameters) : null,
      ),
    );
  }
  return null;
}
