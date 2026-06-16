import { defineStore } from 'pinia';
import type { DayPlan, DayPlanItem } from '../models/dayPlan';
import { dayPlanApi } from '../api/dayPlanApi';
import { messages } from '../constants/messages';
import { toast } from '../utils/message';
import { useSpotStore } from './spotStore';
import { optimizeRoute } from '../utils/routeOptimizer';

export const useDayPlanStore = defineStore('dayPlan', {
  state: () => ({ dayPlans: dayPlanApi.list() as DayPlan[] }),
  actions: {
    ensureDay(tripId: string, dayIndex = 1, date = new Date().toISOString().slice(0, 10)) {
      let day = this.dayPlans.find((item) => item.trip_id === tripId && item.day_index === dayIndex);
      if (!day) {
        day = { id: crypto.randomUUID(), trip_id: tripId, day_index: dayIndex, date, items: [] };
        this.dayPlans.push(day);
      }
      return day;
    },
    addSpot(tripId: string, spotId: string, dayIndex = 1) {
      const day = this.ensureDay(tripId, dayIndex);
      const item: DayPlanItem = { spot_id: spotId, start_time: '10:00', end_time: '12:00', note: '现场调整', transport: 'metro' };
      day.items.push(item);
      dayPlanApi.save(this.dayPlans);
      toast.ok(messages.spotAdded);
    },
    reorder(tripId: string, dayIndex: number, from: number, to: number) {
      const day = this.ensureDay(tripId, dayIndex);
      const [moved] = day.items.splice(from, 1);
      if (moved) day.items.splice(to, 0, moved);
      dayPlanApi.save(this.dayPlans);
    },
    optimizeDayRoute(tripId: string, dayIndex: number) {
      const day = this.ensureDay(tripId, dayIndex);
      if (day.items.length <= 2) return;

      const spotStore = useSpotStore();
      const spots = day.items
        .map((item) => spotStore.spots.find((spot) => spot.id === item.spot_id))
        .filter(Boolean) as any[];

      if (spots.length <= 2) return;

      const optimizedSpots = optimizeRoute(spots);
      const optimizedItems: DayPlanItem[] = [];

      for (const spot of optimizedSpots) {
        const item = day.items.find((item) => item.spot_id === spot.id);
        if (item) optimizedItems.push(item);
      }

      day.items = optimizedItems;
      dayPlanApi.save(this.dayPlans);
      toast.ok(messages.routeOptimized);
    },
  },
});

