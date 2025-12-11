"use client"

import React, { useState, useEffect, useMemo } from 'react'

// Types
interface Event {
  id: string
  clientId: string
  venueName: string
  venueAddress: string
  zipCode: string
  latitude: number
  longitude: number
  eventDate: string
  eventTime: string
  notes: string
  conflicts: string[]
}

interface Client {
  id: string
  name: string
  contactEmail: string
  contactPhone: string
  assignedZipCodes: string[]
  color: string
}

// Utility Functions
const generateId = () => Math.random().toString(36).substr(2, 9)

const haversineDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
  const R = 3959
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLon = (lon2 - lon1) * Math.PI / 180
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c
}

const geocodeAddress = (address: string): { lat: number; lng: number } => {
  const hash = address.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0)
  return {
    lat: 40.7128 + (hash % 100) / 100,
    lng: -74.0060 + (hash % 100) / 100
  }
}

const extractZipCode = (address: string): string => {
  const zipMatch = address.match(/\b\d{5}\b/)
  return zipMatch ? zipMatch[0] : ''
}

// Sample Data
const initialClients: Client[] = [
  { id: '1', name: 'Acme Events', contactEmail: 'contact@acme.com', contactPhone: '555-0101', assignedZipCodes: ['10001', '10002', '10003'], color: '#3b82f6' },
  { id: '2', name: 'Premier Productions', contactEmail: 'info@premier.com', contactPhone: '555-0102', assignedZipCodes: ['10004', '10005'], color: '#10b981' },
  { id: '3', name: 'Elite Entertainment', contactEmail: 'hello@elite.com', contactPhone: '555-0103', assignedZipCodes: ['10006', '10007'], color: '#f59e0b' },
]

const initialEvents: Event[] = [
  {
    id: '1',
    clientId: '1',
    venueName: 'Grand Ballroom',
    venueAddress: '123 Main St, New York, NY 10001',
    zipCode: '10001',
    latitude: 40.7489,
    longitude: -73.9680,
    eventDate: '2024-02-15',
    eventTime: '18:00',
    notes: 'Corporate gala event',
    conflicts: []
  },
  {
    id: '2',
    clientId: '2',
    venueName: 'Riverside Convention Center',
    venueAddress: '456 River Rd, New York, NY 10004',
    zipCode: '10004',
    latitude: 40.7589,
    longitude: -73.9780,
    eventDate: '2024-02-15',
    eventTime: '19:00',
    notes: 'Product launch',
    conflicts: []
  }
]

export default function TerritoryManagementApp() {
  const [activeTab, setActiveTab] = useState<'map' | 'events' | 'clients'>('map')
  const [clients, setClients] = useState<Client[]>(initialClients)
  const [events, setEvents] = useState<Event[]>(initialEvents)
  const [showEventForm, setShowEventForm] = useState(false)
  const [showClientForm, setShowClientForm] = useState(false)
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null)
  const [selectedClient, setSelectedClient] = useState<Client | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [filterClient, setFilterClient] = useState<string>('all')
  const [filterConflicts, setFilterConflicts] = useState<string>('all')

  const [eventForm, setEventForm] = useState({
    clientId: '',
    venueName: '',
    venueAddress: '',
    eventDate: '',
    eventTime: '',
    notes: ''
  })

  const [clientForm, setClientForm] = useState({
    name: '',
    contactEmail: '',
    contactPhone: '',
    assignedZipCodes: ''
  })

  useEffect(() => {
    const savedClients = localStorage.getItem('territoryClients')
    const savedEvents = localStorage.getItem('territoryEvents')
    
    if (savedClients) setClients(JSON.parse(savedClients))
    if (savedEvents) setEvents(JSON.parse(savedEvents))
  }, [])

  useEffect(() => {
    localStorage.setItem('territoryClients', JSON.stringify(clients))
  }, [clients])

  useEffect(() => {
    localStorage.setItem('territoryEvents', JSON.stringify(events))
  }, [events])

  useEffect(() => {
    const updatedEvents = events.map(event => {
      const conflicts: string[] = []
      
      events.forEach(otherEvent => {
        if (event.id !== otherEvent.id && event.eventDate === otherEvent.eventDate) {
          const distance = haversineDistance(
            event.latitude,
            event.longitude,
            otherEvent.latitude,
            otherEvent.longitude
          )
          
          if (distance <= 15) {
            conflicts.push(otherEvent.id)
          }
        }
      })
      
      return { ...event, conflicts }
    })
    
    if (JSON.stringify(updatedEvents) !== JSON.stringify(events)) {
      setEvents(updatedEvents)
    }
  }, [events])

  const checkConflicts = (newEvent: Partial<Event>): string[] => {
    if (!newEvent.latitude || !newEvent.longitude || !newEvent.eventDate) return []
    
    const conflicts: string[] = []
    
    events.forEach(event => {
      if (event.eventDate === newEvent.eventDate) {
        const distance = haversineDistance(
          newEvent.latitude!,
          newEvent.longitude!,
          event.latitude,
          event.longitude
        )
        
        if (distance <= 15) {
          conflicts.push(event.id)
        }
      }
    })
    
    return conflicts
  }

  const checkZipCodeRights = (clientId: string, zipCode: string): boolean => {
    const client = clients.find(c => c.id === clientId)
    if (!client) return false
    
    const otherClientHasZip = clients.some(c => 
      c.id !== clientId && c.assignedZipCodes.includes(zipCode)
    )
    
    return !otherClientHasZip || client.assignedZipCodes.includes(zipCode)
  }

  const handleEventSubmit = () => {
    const coords = geocodeAddress(eventForm.venueAddress)
    const zipCode = extractZipCode(eventForm.venueAddress)
    
    if (!checkZipCodeRights(eventForm.clientId, zipCode)) {
      alert(`This zip code (${zipCode}) is assigned to another client. You cannot schedule events here.`)
      return
    }
    
    const newEvent: Event = {
      id: selectedEvent?.id || generateId(),
      clientId: eventForm.clientId,
      venueName: eventForm.venueName,
      venueAddress: eventForm.venueAddress,
      zipCode,
      latitude: coords.lat,
      longitude: coords.lng,
      eventDate: eventForm.eventDate,
      eventTime: eventForm.eventTime,
      notes: eventForm.notes,
      conflicts: []
    }
    
    const conflicts = checkConflicts(newEvent)
    
    if (conflicts.length > 0 && !selectedEvent) {
      const conflictDetails = conflicts.map(id => {
        const event = events.find(e => e.id === id)
        return event ? `${event.venueName} (${event.eventDate})` : ''
      }).join(', ')
      
      const proceed = window.confirm(
        `Warning: This event conflicts with ${conflicts.length} existing event(s): ${conflictDetails}. Do you want to proceed anyway?`
      )
      
      if (!proceed) return
    }
    
    if (selectedEvent) {
      setEvents(events.map(e => e.id === selectedEvent.id ? newEvent : e))
    } else {
      setEvents([...events, newEvent])
    }
    
    resetEventForm()
  }

  const resetEventForm = () => {
    setEventForm({
      clientId: '',
      venueName: '',
      venueAddress: '',
      eventDate: '',
      eventTime: '',
      notes: ''
    })
    setSelectedEvent(null)
    setShowEventForm(false)
  }

  const handleClientSubmit = () => {
    const zipCodes = clientForm.assignedZipCodes
      .split(',')
      .map(z => z.trim())
      .filter(z => z.match(/^\d{5}$/))
    
    const newClient: Client = {
      id: selectedClient?.id || generateId(),
      name: clientForm.name,
      contactEmail: clientForm.contactEmail,
      contactPhone: clientForm.contactPhone,
      assignedZipCodes: zipCodes,
      color: selectedClient?.color || `#${Math.floor(Math.random()*16777215).toString(16)}`
    }
    
    if (selectedClient) {
      setClients(clients.map(c => c.id === selectedClient.id ? newClient : c))
    } else {
      setClients([...clients, newClient])
    }
    
    resetClientForm()
  }

  const resetClientForm = () => {
    setClientForm({
      name: '',
      contactEmail: '',
      contactPhone: '',
      assignedZipCodes: ''
    })
    setSelectedClient(null)
    setShowClientForm(false)
  }

  const handleEditEvent = (event: Event) => {
    setSelectedEvent(event)
    setEventForm({
      clientId: event.clientId,
      venueName: event.venueName,
      venueAddress: event.venueAddress,
      eventDate: event.eventDate,
      eventTime: event.eventTime,
      notes: event.notes
    })
    setShowEventForm(true)
  }

  const handleEditClient = (client: Client) => {
    setSelectedClient(client)
    setClientForm({
      name: client.name,
      contactEmail: client.contactEmail,
      contactPhone: client.contactPhone,
      assignedZipCodes: client.assignedZipCodes.join(', ')
    })
    setShowClientForm(true)
  }

  const handleDeleteEvent = (id: string) => {
    if (window.confirm('Are you sure you want to delete this event?')) {
      setEvents(events.filter(e => e.id !== id))
    }
  }

  const handleDeleteClient = (id: string) => {
    if (window.confirm('Are you sure you want to delete this client?')) {
      setClients(clients.filter(c => c.id !== id))
      setEvents(events.filter(e => e.clientId !== id))
    }
  }

  const filteredEvents = useMemo(() => {
    return events.filter(event => {
      const matchesSearch = event.venueName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          event.venueAddress.toLowerCase().includes(searchTerm.toLowerCase())
      const matchesClient = filterClient === 'all' || event.clientId === filterClient
      const matchesConflicts = filterConflicts === 'all' || 
                              (filterConflicts === 'conflicts' && event.conflicts.length > 0) ||
                              (filterConflicts === 'no-conflicts' && event.conflicts.length === 0)
      
      return matchesSearch && matchesClient && matchesConflicts
    })
  }, [events, searchTerm, filterClient, filterConflicts])

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-3">
              <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              <h1 className="text-2xl font-bold text-gray-900">Territory Manager</h1>
            </div>
            
            <div className="flex items-center space-x-2">
              <button 
                onClick={() => setShowEventForm(true)} 
                className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                New Event
              </button>
              <button 
                onClick={() => setShowClientForm(true)} 
                className="inline-flex items-center px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 transition-colors"
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
                New Client
              </button>
            </div>
          </div>
          
          {/* Navigation Tabs */}
          <div className="flex space-x-8 border-t border-gray-200">
            <button
              onClick={() => setActiveTab('map')}
              className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                activeTab === 'map'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Map View
            </button>
            <button
              onClick={() => setActiveTab('events')}
              className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                activeTab === 'events'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Events
            </button>
            <button
              onClick={() => setActiveTab('clients')}
              className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                activeTab === 'clients'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Clients
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Map View */}
        {activeTab === 'map' && (
          <div className="space-y-6">
            <div className="bg-white rounded-lg shadow-sm border border-gray-200">
              <div className="p-6 border-b border-gray-200">
                <h2 className="text-xl font-semibold">Territory Map</h2>
                <p className="text-sm text-gray-600 mt-1">Visual representation of all scheduled events and their 15-mile radius zones</p>
              </div>
              <div className="p-6">
                <div className="relative bg-gradient-to-br from-blue-50 to-indigo-100 rounded-lg overflow-hidden border-2 border-blue-200" style={{ height: '600px' }}>
                  {/* Grid Background */}
                  <div className="absolute inset-0" style={{
                    backgroundImage: 'linear-gradient(rgba(59, 130, 246, 0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(59, 130, 246, 0.1) 1px, transparent 1px)',
                    backgroundSize: '50px 50px'
                  }} />
                  
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="relative w-full h-full">
                      {events.map(event => {
                        const client = clients.find(c => c.id === event.clientId)
                        const hasConflicts = event.conflicts.length > 0
                        
                        return (
                          <div
                            key={event.id}
                            className="absolute cursor-pointer group"
                            style={{
                              left: `${((event.longitude + 74.0060) / 0.5) * 100}%`,
                              top: `${((40.8 - event.latitude) / 0.2) * 100}%`,
                              transform: 'translate(-50%, -50%)'
                            }}
                          >
                            {/* 15-mile radius circle */}
                            <div
                              className={`absolute rounded-full border-2 transition-all duration-300 ${
                                hasConflicts 
                                  ? 'bg-red-500 border-red-600 opacity-30 animate-pulse' 
                                  : 'bg-blue-500 border-blue-600 opacity-20'
                              }`}
                              style={{
                                width: '140px',
                                height: '140px',
                                left: '50%',
                                top: '50%',
                                transform: 'translate(-50%, -50%)'
                              }}
                            />
                            
                            {/* Event marker */}
                            <div
                              className={`w-10 h-10 rounded-full border-3 shadow-xl flex items-center justify-center transform transition-all duration-200 hover:scale-125 ${
                                hasConflicts ? 'border-red-700 animate-bounce' : 'border-white'
                              }`}
                              style={{ backgroundColor: client?.color }}
                            >
                              <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 24 24">
                                <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
                              </svg>
                            </div>
                            
                            {/* Tooltip */}
                            <div className="absolute left-full ml-3 top-0 bg-white rounded-lg shadow-2xl p-4 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-10 border border-gray-200">
                              <div className="flex items-center space-x-2 mb-2">
                                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: client?.color }} />
                                <p className="font-bold text-base">{event.venueName}</p>
                              </div>
                              <p className="text-sm text-gray-700 font-medium">{client?.name}</p>
                              <p className="text-xs text-gray-500 mt-1">{event.venueAddress}</p>
                              <p className="text-xs text-gray-600 mt-1 font-semibold">{event.eventDate} at {event.eventTime}</p>
                              {hasConflicts && (
                                <div className="mt-2 pt-2 border-t border-gray-200">
                                  <p className="text-xs text-red-700 flex items-center font-bold">
                                    <svg className="w-4 h-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
                                      <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                                    </svg>
                                    {event.conflicts.length} Conflict{event.conflicts.length > 1 ? 's' : ''}
                                  </p>
                                </div>
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                  
                  {/* Map Legend */}
                  <div className="absolute bottom-4 left-4 bg-white rounded-lg shadow-xl p-4 space-y-3 border border-gray-200">
                    <p className="font-bold text-sm mb-3 text-gray-800">Legend</p>
                    {clients.map(client => (
                      <div key={client.id} className="flex items-center space-x-3">
                        <div
                          className="w-5 h-5 rounded-full border-2 border-white shadow-md"
                          style={{ backgroundColor: client.color }}
                        />
                        <span className="text-sm font-medium text-gray-700">{client.name}</span>
                      </div>
                    ))}
                    <div className="flex items-center space-x-3 pt-3 border-t border-gray-200">
                      <div className="w-5 h-5 rounded-full bg-red-500 border-2 border-red-700 shadow-md" />
                      <span className="text-sm font-medium text-gray-700">Has Conflicts</span>
                    </div>
                    <div className="flex items-center space-x-3">
                      <div className="w-5 h-5 rounded-full border-2 border-blue-500 bg-blue-100" />
                      <span className="text-sm font-medium text-gray-700">15-Mile Radius</span>
                    </div>
                  </div>
                  
                  {/* Map Controls */}
                  <div className="absolute top-4 right-4 bg-white rounded-lg shadow-xl p-2 space-y-2 border border-gray-200">
                    <button className="p-2 hover:bg-gray-100 rounded transition-colors" title="Zoom In">
                      <svg className="w-5 h-5 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                      </svg>
                    </button>
                    <button className="p-2 hover:bg-gray-100 rounded transition-colors" title="Zoom Out">
                      <svg className="w-5 h-5 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
                      </svg>
                    </button>
                    <div className="border-t border-gray-200 my-1" />
                    <button className="p-2 hover:bg-gray-100 rounded transition-colors" title="Reset View">
                      <svg className="w-5 h-5 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Events View */}
        {activeTab === 'events' && (
          <div className="space-y-6">
            {/* Filters */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Search Events</label>
                  <div className="relative">
                    <svg className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                    <input
                      type="text"
                      placeholder="Search by venue or address..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
                
                <div>
                  <label className="block text-sm font-medium mb-1">Filter by Client</label>
                  <select
                    value={filterClient}
                    onChange={(e) => setFilterClient(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="all">All Clients</option>
                    {clients.map(client => (
                      <option key={client.id} value={client.id}>{client.name}</option>
                    ))}
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium mb-1">Filter by Status</label>
                  <select
                    value={filterConflicts}
                    onChange={(e) => setFilterConflicts(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="all">All Events</option>
                    <option value="conflicts">With Conflicts</option>
                    <option value="no-conflicts">No Conflicts</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Events List */}
            <div className="grid grid-cols-1 gap-4">
              {filteredEvents.length === 0 ? (
                <div className="bg-white rounded-lg shadow-sm border border-gray-200 py-12 text-center">
                  <svg className="w-12 h-12 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  <p className="text-gray-500">No events found</p>
                </div>
              ) : (
                filteredEvents.map(event => {
                  const client = clients.find(c => c.id === event.clientId)
                  const hasConflicts = event.conflicts.length > 0
                  
                  return (
                    <div key={event.id} className={`bg-white rounded-lg shadow-sm border ${hasConflicts ? 'border-red-300' : 'border-gray-200'} p-6`}>
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center space-x-3 mb-2">
                            <div
                              className="w-3 h-3 rounded-full"
                              style={{ backgroundColor: client?.color }}
                            />
                            <h3 className="text-lg font-semibold">{event.venueName}</h3>
                            {hasConflicts && (
                              <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">
                                <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 20 20">
                                  <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                                </svg>
                                {event.conflicts.length} Conflict(s)
                              </span>
                            )}
                            {!hasConflicts && (
                              <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                                <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 20 20">
                                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                                </svg>
                                Clear
                              </span>
                            )}
                          </div>
                          
                          <div className="space-y-1 text-sm text-gray-600">
                            <p><strong>Client:</strong> {client?.name}</p>
                            <p><strong>Address:</strong> {event.venueAddress}</p>
                            <p><strong>Zip Code:</strong> {event.zipCode}</p>
                            <p><strong>Date & Time:</strong> {event.eventDate} at {event.eventTime}</p>
                            {event.notes && <p><strong>Notes:</strong> {event.notes}</p>}
                          </div>
                          
                          {hasConflicts && (
                            <div className="mt-3 p-3 bg-red-50 rounded-lg">
                              <p className="text-sm font-medium text-red-800 mb-2">Conflicting Events:</p>
                              <ul className="space-y-1">
                                {event.conflicts.map(conflictId => {
                                  const conflictEvent = events.find(e => e.id === conflictId)
                                  if (!conflictEvent) return null
                                  const distance = haversineDistance(
                                    event.latitude,
                                    event.longitude,
                                    conflictEvent.latitude,
                                    conflictEvent.longitude
                                  ).toFixed(1)
                                  return (
                                    <li key={conflictId} className="text-sm text-red-700">
                                      {conflictEvent.venueName} ({distance} miles away)
                                    </li>
                                  )
                                })}
                              </ul>
                            </div>
                          )}
                        </div>
                        
                        <div className="flex space-x-2 ml-4">
                          <button
                            onClick={() => handleEditEvent(event)}
                            className="p-2 text-gray-600 hover:text-gray-900 border border-gray-300 rounded-md hover:bg-gray-50"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                          </button>
                          <button
                            onClick={() => handleDeleteEvent(event.id)}
                            className="p-2 text-gray-600 hover:text-red-600 border border-gray-300 rounded-md hover:bg-gray-50"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </div>
        )}

        {/* Clients View */}
        {activeTab === 'clients' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {clients.map(client => {
              const clientEvents = events.filter(e => e.clientId === client.id)
              
              return (
                <div key={client.id} className="bg-white rounded-lg shadow-sm border border-gray-200">
                  <div className="p-6 border-b border-gray-200">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div
                          className="w-4 h-4 rounded-full"
                          style={{ backgroundColor: client.color }}
                        />
                        <h3 className="text-lg font-semibold">{client.name}</h3>
                      </div>
                      <div className="flex space-x-1">
                        <button
                          onClick={() => handleEditClient(client)}
                          className="p-1 text-gray-600 hover:text-gray-900"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                        </button>
                        <button
                          onClick={() => handleDeleteClient(client.id)}
                          className="p-1 text-gray-600 hover:text-red-600"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="p-6 space-y-4">
                    <div className="space-y-2 text-sm">
                      <p><strong>Email:</strong> {client.contactEmail}</p>
                      <p><strong>Phone:</strong> {client.contactPhone}</p>
                      <p><strong>Events:</strong> {clientEvents.length}</p>
                    </div>
                    
                    <div>
                      <p className="text-sm font-semibold mb-2">Assigned Zip Codes ({client.assignedZipCodes.length})</p>
                      <div className="flex flex-wrap gap-2">
                        {client.assignedZipCodes.length > 0 ? (
                          client.assignedZipCodes.map(zip => (
                            <span
                              key={zip}
                              className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-blue-100 text-blue-800"
                            >
                              {zip}
                            </span>
                          ))
                        ) : (
                          <span className="text-sm text-gray-500">No zip codes assigned</span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </main>

      {/* Event Form Sidebar */}
      {showEventForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-end">
          <div className="bg-white w-full max-w-md h-full overflow-y-auto shadow-xl">
            <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
              <h2 className="text-xl font-semibold">
                {selectedEvent ? 'Edit Event' : 'New Event'}
              </h2>
              <button onClick={resetEventForm} className="p-1 text-gray-600 hover:text-gray-900">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Client *</label>
                <select
                  value={eventForm.clientId}
                  onChange={(e) => setEventForm({ ...eventForm, clientId: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select a client</option>
                  {clients.map(client => (
                    <option key={client.id} value={client.id}>{client.name}</option>
                  ))}
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-1">Venue Name *</label>
                <input
                  type="text"
                  value={eventForm.venueName}
                  onChange={(e) => setEventForm({ ...eventForm, venueName: e.target.value })}
                  placeholder="Grand Ballroom"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-1">Venue Address *</label>
                <input
                  type="text"
                  value={eventForm.venueAddress}
                  onChange={(e) => setEventForm({ ...eventForm, venueAddress: e.target.value })}
                  placeholder="123 Main St, New York, NY 10001"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <p className="text-xs text-gray-500 mt-1">Include zip code for territory validation</p>
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-1">Event Date *</label>
                <input
                  type="date"
                  value={eventForm.eventDate}
                  onChange={(e) => setEventForm({ ...eventForm, eventDate: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-1">Event Time *</label>
                <input
                  type="time"
                  value={eventForm.eventTime}
                  onChange={(e) => setEventForm({ ...eventForm, eventTime: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-1">Notes</label>
                <textarea
                  value={eventForm.notes}
                  onChange={(e) => setEventForm({ ...eventForm, notes: e.target.value })}
                  placeholder="Additional event details..."
                  rows={4}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              
              <div className="flex space-x-3 pt-4">
                <button
                  onClick={handleEventSubmit}
                  disabled={!eventForm.clientId || !eventForm.venueName || !eventForm.venueAddress || !eventForm.eventDate || !eventForm.eventTime}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {selectedEvent ? 'Update Event' : 'Create Event'}
                </button>
                <button 
                  onClick={resetEventForm}
                  className="px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Client Form Sidebar */}
      {showClientForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-end">
          <div className="bg-white w-full max-w-md h-full overflow-y-auto shadow-xl">
            <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
              <h2 className="text-xl font-semibold">
                {selectedClient ? 'Edit Client' : 'New Client'}
              </h2>
              <button onClick={resetClientForm} className="p-1 text-gray-600 hover:text-gray-900">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Client Name *</label>
                <input
                  type="text"
                  value={clientForm.name}
                  onChange={(e) => setClientForm({ ...clientForm, name: e.target.value })}
                  placeholder="Acme Events"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-1">Contact Email *</label>
                <input
                  type="email"
                  value={clientForm.contactEmail}
                  onChange={(e) => setClientForm({ ...clientForm, contactEmail: e.target.value })}
                  placeholder="contact@acme.com"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-1">Contact Phone *</label>
                <input
                  type="tel"
                  value={clientForm.contactPhone}
                  onChange={(e) => setClientForm({ ...clientForm, contactPhone: e.target.value })}
                  placeholder="555-0101"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-1">Assigned Zip Codes</label>
                <textarea
                  value={clientForm.assignedZipCodes}
                  onChange={(e) => setClientForm({ ...clientForm, assignedZipCodes: e.target.value })}
                  placeholder="10001, 10002, 10003"
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <p className="text-xs text-gray-500 mt-1">Enter zip codes separated by commas</p>
              </div>
              
              <div className="flex space-x-3 pt-4">
                <button
                  onClick={handleClientSubmit}
                  disabled={!clientForm.name || !clientForm.contactEmail || !clientForm.contactPhone}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {selectedClient ? 'Update Client' : 'Create Client'}
                </button>
                <button 
                  onClick={resetClientForm}
                  className="px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// END OF FILE