<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class RoomResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'room_id' => $this->room_id,
            'faculty_id' => $this->faculty_id,
            'category_id' => $this->category_id,
            'name' => $this->name,
            'slug' => $this->slug,
            'description' => $this->description,
            'capacity' => $this->capacity,
            'floor' => $this->floor,
            'layout_type' => $this->layout_type,
            'facilities' => $this->facilities,
            'status' => $this->status,
            // Jika ada foto di storage/app/public/rooms, tampilkan URL publiknya
            'img' => $this->img ? asset('storage/' . $this->img) : null,
            'availability' => $this->when(
                $this->resource->getAttribute('availability') !== null,
                fn () => $this->resource->getAttribute('availability')
            ),
            'faculty' => $this->whenLoaded('faculty'),
            'category' => $this->whenLoaded('category'),
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}