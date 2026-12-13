<?php

namespace App\Http\Requests;

use App\Services\RoomAvailabilityService;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StoreBookingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'room_ids' => 'required|array|min:1',
            'room_ids.*' => 'required|integer|distinct|exists:rooms,room_id',
            'borrower_name' => 'required|string|min:3|max:150',
            'identity_number' => 'required|string|min:5|max:50',
            'email' => 'required|email|max:150',
            'phone' => 'required|string|min:9|max:30',
            'unit' => 'required|string|min:2|max:150',
            'activity_name' => 'required|string|min:5|max:200',
            'start_date' => 'required|date',
            'end_date' => 'required|date|after_or_equal:start_date',
            'start_time' => ['required', Rule::in(RoomAvailabilityService::sessionStartTimes())],
            'end_time' => ['required', Rule::in(RoomAvailabilityService::sessionEndTimes())],
            'participants' => 'required|integer|min:1',
            'notes' => 'nullable|string|max:1000',
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'start_time.in' => 'Jam mulai harus sesuai jadwal sesi kuliah A–P (07:30–22:30 WITA).',
            'end_time.in' => 'Jam selesai harus sesuai jadwal sesi kuliah A–P (08:20–23:20 WITA).',
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator) {
            $startTime = (string) $this->input('start_time', '');
            $endTime = (string) $this->input('end_time', '');

            if ($startTime !== '' && $endTime !== '' && $endTime <= $startTime) {
                $validator->errors()->add('end_time', 'Jam selesai harus lebih akhir daripada jam mulai.');
            }
        });
    }
}
